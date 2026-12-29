// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** The network as Python, for Keras or PyTorch, ready to copy or download. */
import { useEffect, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";

import { generateCode, type Framework } from "../lib/code-generation";
import { codeTheme } from "../lib/code-theme";
import { parseGraphToDAG } from "../lib/dag-parser";
import { useFlowStore } from "../lib/flow-store";
import { downloadFile } from "../lib/project-file";
import { note } from "../lib/visits";
import { useNetwork } from "./NetworkContext";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

const EXTENSIONS = [python(), codeTheme];
const DONE_MS = 1800;

type Output = { code: string } | { problem: string };

export function CodeViewer({ framework }: { framework: Framework }) {
  const { nodes, edges, training } = useFlowStore();
  const { status } = useNetwork();
  const [output, setOutput] = useState<Output | null>(null);
  const [done, setDone] = useState<"copy" | "copy-failed" | "download" | null>(null);

  useEffect(() => {
    if (nodes.length === 0) {
      setOutput(null);
      return;
    }
    const dag = parseGraphToDAG(nodes, edges);
    if (!dag.isValid) {
      setOutput({ problem: dag.errors.join(". ") });
      return;
    }
    // Generation is async: only the latest request may answer.
    let isCurrent = true;
    generateCode(dag, framework, training)
      .then((code) => isCurrent && setOutput({ code }))
      .catch((error: unknown) => {
        console.error("Code generation failed:", error);
        if (isCurrent) setOutput({ problem: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      isCurrent = false;
    };
  }, [nodes, edges, training, framework]);

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(null), DONE_MS);
    return () => window.clearTimeout(timer);
  }, [done]);

  const code = output && "code" in output ? output.code : null;

  const handleCopy = () => {
    if (!code) return;
    setDone("copy");
    note("copied code", framework);
    navigator.clipboard.writeText(code).catch(() => setDone("copy-failed"));
  };

  const handleDownload = () => {
    if (!code) return;
    downloadFile("neura_model.py", code, "text/x-python");
    setDone("download");
    note("downloaded code", framework);
  };

  return (
    <div className="flex h-full flex-col">
      {code && status.phase !== "ready" && (
        <p className="shrink-0 border-b border-rule-soft px-4 py-2.5 text-[13px] leading-5 text-warn">
          Check the network before you use this. {status.title}.
        </p>
      )}
      <div className="min-h-0 flex-1">
        {code ? (
          <CodeMirror
            value={code}
            height="100%"
            theme="none"
            extensions={EXTENSIONS}
            editable={false}
            basicSetup={{ foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false }}
            className="h-full pt-2"
          />
        ) : (
          <div className="grid h-full place-items-center px-10 text-center">
            <div>
              <p className="font-display text-lg">
                {output ? "No code yet" : "Your code writes itself"}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                {output && "problem" in output
                  ? output.problem
                  : "Add a layer and the Python for it appears here."}
              </p>
            </div>
          </div>
        )}
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-rule-soft px-4 py-2.5">
        <Button variant="secondary" size="sm" disabled={!code} onClick={handleCopy}>
          <Icon name={done === "copy" ? "check" : "copy"} />
          {done === "copy" ? "Copied" : done === "copy-failed" ? "Copy failed" : "Copy code"}
        </Button>
        <Button
          variant="secondary"
          size="icon"
          disabled={!code}
          onClick={handleDownload}
          aria-label="Download Python file"
          title="Download Python file"
        >
          <Icon name={done === "download" ? "check" : "file-down"} />
        </Button>
      </footer>
    </div>
  );
}
