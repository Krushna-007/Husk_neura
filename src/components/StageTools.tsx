// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The tools for the stage, in one place, with their shortcuts. */
import { useMemo } from "react";
import { useReactFlow, useViewport } from "@xyflow/react";

import { useFlowStore } from "../lib/flow-store";
import { useUiStore } from "../lib/ui-store";
import { useGraphActions } from "../lib/use-graph-actions";
import { keyLabel, useShortcuts } from "../lib/use-shortcuts";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export function StageTools() {
  const flow = useReactFlow();
  const { zoom } = useViewport();
  const actions = useGraphActions();
  const openQuickAdd = useUiStore((state) => state.openQuickAdd);
  const { nodes, undo, redo, canUndo, canRedo } = useFlowStore();
  const isEmpty = nodes.length === 0;

  const shortcuts = useMemo(() => {
    const store = useFlowStore.getState;
    const paste = () => {
      const stage = document.querySelector(".react-flow")?.getBoundingClientRect();
      if (!stage || !store().canPaste()) return;
      store().pasteNodes(
        flow.screenToFlowPosition({
          x: stage.left + stage.width / 2,
          y: stage.top + stage.height / 2,
        })
      );
    };
    const redoStep = () => store().redo();
    return {
      "mod+k": () => openQuickAdd(),
      "mod+z": () => store().undo(),
      "mod+shift+z": redoStep,
      "mod+y": redoStep,
      "mod+c": () => {
        // Leave the clipboard alone when text is selected, such as code.
        const text = window.getSelection()?.toString();
        if (text) {
          void navigator.clipboard.writeText(text);
          return;
        }
        store().copyNodes(store().nodes.filter((n) => n.selected).map((n) => n.id));
      },
      "mod+v": paste,
      "mod+a": () => flow.setNodes((all) => all.map((n) => ({ ...n, selected: true }))),
      "mod+d": () => actions.duplicate(store().nodes.filter((n) => n.selected).map((n) => n.id)),
      "shift+t": () => actions.tidy(),
      "shift+f": () => actions.showAll(),
    };
  }, [flow, actions, openQuickAdd]);
  useShortcuts(shortcuts);

  return (
    <div role="toolbar" aria-label="Stage tools" className="absolute bottom-4 left-1/2 z-[5] flex -translate-x-1/2 items-center rounded-lg bg-chrome p-1 shadow-md">
      <ToolButton icon="rotate-ccw" label="Undo" keys="mod+z" onClick={undo} disabled={!canUndo()} />
      <ToolButton icon="rotate-cw" label="Redo" keys="mod+shift+z" onClick={redo} disabled={!canRedo()} />
      <ToolButton icon="layout-grid" label="Tidy up" keys="shift+t" onClick={actions.tidy} disabled={isEmpty} />
      <span aria-hidden className="mx-1.5 h-4 w-px bg-rule" />
      <ToolButton icon="minus" label="Zoom out" onClick={() => void flow.zoomOut({ duration: 180 })} />
      <button
        type="button"
        onClick={actions.showAll}
        title={`Fit the network (${keyLabel("shift+f")})`}
        aria-label="Fit the network to the stage"
        className="press h-9 w-12 rounded-md text-[13px] tabular-nums text-ink-muted hover:bg-raised hover:text-ink"
      >
        {Math.round(zoom * 100)}%
      </button>
      <ToolButton icon="plus" label="Zoom in" onClick={() => void flow.zoomIn({ duration: 180 })} />
    </div>
  );
}

interface ToolButtonProps {
  icon: string;
  label: string;
  keys?: string;
  onClick: () => void;
  disabled?: boolean;
}

function ToolButton({ icon, label, keys, ...props }: ToolButtonProps) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={keys ? `${label} (${keyLabel(keys)})` : label}
      {...props}
    >
      <Icon name={icon} />
    </Button>
  );
}
