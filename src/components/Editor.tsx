// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * The editor: palette, stage and panel. The playground and the courses share
 * it. A course puts its lesson where the playground has the code.
 */
import { useLayoutEffect, useState, type ReactNode } from "react";
import { ReactFlowProvider } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { useFlowStore } from "../lib/flow-store";
import { openWorkspace } from "../lib/project-file";
import type { Page } from "../lib/router";
import { useUiStore } from "../lib/ui-store";
import { CanvasEditor } from "./CanvasEditor";
import { DeviceWarning } from "./DeviceWarning";
import { NetworkProvider } from "./NetworkContext";
import { OutputPanel } from "./OutputPanel";
import { Palette } from "./Palette";
import { QuickAdd } from "./QuickAdd";
import { SettingsPanel } from "./SettingsPanel";
import { TopBar } from "./TopBar";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

interface EditorProps {
  page: Page;
  /** Where this network is kept in the browser. */
  workspace: string;
  tools: ReactNode;
  lesson?: ReactNode;
}

const PANEL = "z-20 shrink-0 overflow-hidden bg-chrome";

export function Editor({ page, workspace, tools, lesson }: EditorProps) {
  const [opened, setOpened] = useState<string | null>(null);
  useLayoutEffect(() => {
    openWorkspace(workspace);
    setOpened(workspace);
  }, [workspace]);

  if (opened !== workspace) return null;
  return (
    <ReactFlowProvider>
      <NetworkProvider>
        <DeviceWarning />
        <div className="flex h-dvh flex-col bg-paper text-ink">
          <TopBar page={page}>
            {tools}
            <PanelToggles />
          </TopBar>
          <Workbench lesson={lesson} />
          <QuickAdd />
        </div>
      </NetworkProvider>
    </ReactFlowProvider>
  );
}

function Workbench({ lesson }: { lesson?: ReactNode }) {
  const { paletteOpen, panelOpen } = useUiStore();
  const hasSelection = useFlowStore((state) => state.nodes.some((node) => node.selected));
  // A lesson leaves the training for later, so it has the panel to itself.
  const showSettings = !lesson || hasSelection;

  return (
    <div className="relative flex min-h-0 flex-1">
      {paletteOpen && (
        <aside aria-label="Palette" className={cn(PANEL, "w-[264px] border-r border-rule-soft max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:w-[min(300px,85%)]")}>
          <Palette />
        </aside>
      )}
      <main className="min-w-0 flex-1">
        <CanvasEditor />
      </main>
      {panelOpen && (
        <aside
          aria-label="Settings and code"
          className={cn(PANEL, "flex w-[392px] max-w-full flex-col border-l border-rule-soft max-[1099px]:absolute max-[1099px]:inset-y-0 max-[1099px]:right-0")}
        >
          {showSettings && (
            <div className="min-h-[96px] shrink-0 basis-auto overflow-y-auto" style={{ maxHeight: lesson ? "46%" : "58%" }}>
              <SettingsPanel />
            </div>
          )}
          <div className={cn("min-h-0 flex-1", showSettings && "border-t border-rule")}>{lesson ?? <OutputPanel />}</div>
        </aside>
      )}
    </div>
  );
}

function PanelToggles() {
  const { paletteOpen, panelOpen, togglePalette, togglePanel } = useUiStore();
  return (
    <>
      <span aria-hidden className="mx-1 h-4 w-px bg-rule" />
      <Button
        variant="ghost"
        size="icon"
        onClick={togglePalette}
        aria-pressed={paletteOpen}
        aria-label={paletteOpen ? "Hide palette" : "Show palette"}
        title={paletteOpen ? "Hide palette" : "Show palette"}
      >
        <Icon name="panel-left" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={togglePanel}
        aria-pressed={panelOpen}
        aria-label={panelOpen ? "Hide settings and code" : "Show settings and code"}
        title={panelOpen ? "Hide settings and code" : "Show settings and code"}
      >
        <Icon name="panel-left" className="-scale-x-100" />
      </Button>
    </>
  );
}
