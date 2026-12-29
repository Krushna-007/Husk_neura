// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** What you do with a whole network: share it, save it as a file, open one, start over. */
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { useFlowStore } from "../lib/flow-store";
import { downloadFile, packProject, parseProject, serializeProject, unpackProject, type Project } from "../lib/project-file";
import { hrefOf, settle, useRoute } from "../lib/router";
import { useGraphActions } from "../lib/use-graph-actions";
import { note } from "../lib/visits";
import { TutorialGuide } from "./TutorialGuide";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Icon } from "./ui/icon";

const layers = (count: number) => `${count} ${count === 1 ? "layer" : "layers"}`;

export function ProjectTools() {
  const { nodes, edges, training } = useFlowStore();
  const { query } = useRoute();
  const actions = useGraphActions();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<"tour" | "clear" | "share" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [received, setReceived] = useState<Project | null>(null);
  const isEmpty = nodes.length === 0;

  // A link can carry a network. It never replaces work without asking.
  const packed = query.get("n");
  useEffect(() => {
    if (!packed) return;
    settle("playground");
    unpackProject(packed)
      .then((project) => {
        if (useFlowStore.getState().nodes.length === 0) actions.replace(project);
        else setReceived(project);
      })
      .catch((error: Error) => setProblem(error.message));
  }, [packed, actions]);

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      actions.replace(parseProject(await file.text()));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "This file could not be read.");
    }
    // Lets the same file be chosen again.
    input.value = "";
  };

  const handleExport = () => {
    note("exported network");
    downloadFile(`neura-network-${Date.now()}.json`, serializeProject({ nodes, edges, training }), "application/json");
  };

  return (
    <>
      <Tool icon="circle-question-mark" label="Tour" onClick={() => setDialog("tour")} />
      <Tool icon="folder-open" label="Import" onClick={() => fileRef.current?.click()} />
      <Tool icon="arrow-down-to-line" label="Export" disabled={isEmpty} onClick={handleExport} />
      <Tool icon="trash-2" label="Clear" disabled={isEmpty} onClick={() => setDialog("clear")} />
      <Tool icon="link" label="Share" disabled={isEmpty} onClick={() => setDialog("share")} />
      <input ref={fileRef} type="file" accept=".json,application/json" aria-label="Project file" onChange={handleImport} className="hidden" />

      <TutorialGuide isOpen={dialog === "tour"} onClose={() => setDialog(null)} />

      <Dialog open={dialog === "share"} onOpenChange={() => setDialog(null)}>
        <DialogContent className="max-w-md">
          <ShareLink project={{ nodes, edges, training }} />
        </DialogContent>
      </Dialog>

      <Ask
        isOpen={dialog === "clear"}
        title="Clear the stage?"
        text={`This removes ${layers(nodes.length)}. You can bring them back with Undo.`}
        no="Keep layers"
        yes="Clear stage"
        isDestructive
        onClose={() => setDialog(null)}
        onYes={actions.clear}
      />
      <Ask
        isOpen={received !== null}
        title="Open the shared network?"
        text={`It has ${layers(received?.nodes.length ?? 0)} and takes the place of your ${layers(nodes.length)}. Undo brings yours back.`}
        no="Keep mine"
        yes="Open shared network"
        onClose={() => setReceived(null)}
        onYes={() => received && actions.replace(received)}
      />
      <Ask
        isOpen={problem !== null}
        title="That did not open"
        text={`${problem} Your network is unchanged.`}
        no="Close"
        yes="Choose a file"
        onClose={() => setProblem(null)}
        onYes={() => fileRef.current?.click()}
      />
    </>
  );
}

function ShareLink({ project }: { project: Project }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void packProject(project).then((text) =>
      setLink(`${window.location.origin}${window.location.pathname}${hrefOf("playground")}?n=${text}`)
    );
    // The network cannot change while this dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = () => {
    fieldRef.current?.select();
    setCopied("yes");
    note("copied share link");
    navigator.clipboard.writeText(link).catch(() => setCopied("failed"));
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Share this network</DialogTitle>
        <DialogDescription>
          The link itself holds the layers, settings and training. Nothing is uploaded, and changes
          you make later need a new link.
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-2">
        <input
          ref={fieldRef}
          readOnly
          aria-label="Link to this network"
          value={link}
          onFocus={(event) => event.target.select()}
          className="h-10 min-w-0 flex-1 rounded-sm bg-sunken px-3 font-mono text-xs text-ink-2 outline-none focus-visible:outline-2 focus-visible:outline-brand"
        />
        <Button disabled={!link} onClick={copy}>
          <Icon name={copied === "yes" ? "check" : "copy"} />
          {copied === "yes" ? "Copied" : "Copy link"}
        </Button>
      </div>
      {copied === "failed" && (
        <p role="status" className="text-[13px] text-warn">
          The browser did not allow copying. The link is selected, so copy it with the keyboard.
        </p>
      )}
    </>
  );
}

function Ask({ isOpen, title, text, no, yes, isDestructive, onClose, onYes }: {
  isOpen: boolean;
  title: string;
  text: string;
  no: string;
  yes: string;
  isDestructive?: boolean;
  onClose: () => void;
  onYes: () => void;
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {no}
          </Button>
          <Button
            variant={isDestructive ? "destructive" : "default"}
            onClick={() => {
              onYes();
              onClose();
            }}
          >
            {yes}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Icon and word on a wide window, icon alone on a narrow one. */
function Tool({ icon, label, ...props }: { icon: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" title={label} className="px-2.5 max-xl:size-9 max-xl:p-0" {...props}>
      <Icon name={icon} />
      <span className="max-xl:sr-only">{label}</span>
    </Button>
  );
}
