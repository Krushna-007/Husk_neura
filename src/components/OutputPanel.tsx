// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** What the network turns into: its code, or what it costs. */
import { useState } from "react";

import type { Framework } from "../lib/code-generation";
import { CodeViewer } from "./CodeViewer";
import { ModelInspector } from "./ModelInspector";
import { Segmented } from "./ui/segmented";

type View = "code" | "summary";

const VIEWS: { value: View; label: string }[] = [
  { value: "code", label: "Code" },
  { value: "summary", label: "Summary" },
];

const FRAMEWORKS: { value: Framework; label: string }[] = [
  { value: "keras", label: "Keras" },
  { value: "pytorch", label: "PyTorch" },
];

export function OutputPanel() {
  const [view, setView] = useState<View>("code");
  const [framework, setFramework] = useState<Framework>("keras");

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-rule-soft px-4">
        <Segmented label="Output" options={VIEWS} value={view} onChange={setView} />
        {view === "code" && (
          <Segmented label="Framework" options={FRAMEWORKS} value={framework} onChange={setFramework} />
        )}
      </div>
      <div className="min-h-0 flex-1">
        {view === "code" ? <CodeViewer framework={framework} /> : <ModelInspector />}
      </div>
    </div>
  );
}
