/** The network as Python, for Keras or PyTorch, ready to copy or download. */
import { useEffect, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";

import {
  generateFunctionalKerasCode,
  generateKerasCode,
  generatePyTorchCodeFromDAG,
} from "../lib/code-generation";
import { codeTheme } from "../lib/code-theme";
import { parseGraphToDAG, type DAGResult } from "../lib/dag-parser";
import { useFlowStore } from "../lib/flow-store";
import { downloadFile } from "../lib/project-file";
import { useNetwork } from "./NetworkContext";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export type Framework = "keras" | "pytorch";

export const FRAMEWORKS: { value: Framework; label: string }[] = [
  { value: "keras", label: "Keras" },
  { value: "pytorch", label: "PyTorch" },
];

const EXTENSIONS = [python(), codeTheme];
const DONE_MS = 1800;

function checkIfFunctionalAPINeeded(dagResult: DAGResult): boolean {
  const hasMultipleInputs =
    dagResult.orderedNodes.filter((n) => n.type === "Input").length > 1;
  const hasMultipleOutputs =
    dagResult.orderedNodes.filter((n) => n.type === "Output").length > 1;
  const hasComplexStructure = Array.from(dagResult.edgeMap.values()).some(
    (targets) => targets.length > 1
  );
  const hasMergeLayer = dagResult.orderedNodes.some((n) => n.type === "Merge");

  return (
    hasMultipleInputs ||
    hasMultipleOutputs ||
    hasComplexStructure ||
    hasMergeLayer
  );
}

async function generateCode(dag: DAGResult, framework: Framework): Promise<string> {
  if (framework === "pytorch") return generatePyTorchCodeFromDAG(dag);
  return checkIfFunctionalAPINeeded(dag)
    ? generateFunctionalKerasCode(dag)
    : generateKerasCode(dag.orderedNodes);
}

type Output = { code: string } | { problem: string };

export function CodeViewer({ framework }: { framework: Framework }) {
  const { nodes, edges } = useFlowStore();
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
    generateCode(dag, framework)
      .then((code) => isCurrent && setOutput({ code }))
      .catch((error: unknown) => {
        console.error("Code generation failed:", error);
        if (isCurrent) setOutput({ problem: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      isCurrent = false;
    };
  }, [nodes, edges, framework]);

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(null), DONE_MS);
    return () => window.clearTimeout(timer);
  }, [done]);

  const code = output && "code" in output ? output.code : null;

  const handleCopy = () => {
    if (!code) return;
    setDone("copy");
    navigator.clipboard.writeText(code).catch(() => setDone("copy-failed"));
  };

  const handleDownload = () => {
    if (!code) return;
    downloadFile("huskml_model.py", code, "text/x-python");
    setDone("download");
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

      <footer className="flex shrink-0 items-center gap-2 border-t border-rule-soft p-3">
        <Button variant="outline" size="sm" disabled={!code} onClick={handleCopy}>
          <Icon name={done === "copy" ? "check" : "copy"} />
          {done === "copy" ? "Copied" : done === "copy-failed" ? "Copy failed" : "Copy code"}
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={!code}
          onClick={handleDownload}
          aria-label="Download Python file"
          title="Download Python file"
        >
          <Icon name={done === "download" ? "check" : "file-down"} />
        </Button>
        <span className="ml-auto" />
        <FooterLink href="https://neura-huskml.maverickspectrum.com/">Neura online</FooterLink>
        <FooterLink href="https://www.linkedin.com/company/huskml">LinkedIn</FooterLink>
      </footer>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="whitespace-nowrap rounded-sm px-1.5 text-[13px] text-ink-muted transition-colors duration-150 hover:text-ink"
    >
      {children}
    </a>
  );
}
