/** What the network turns into: its code, or what it costs. */
import { useState } from "react";

import { CodeViewer, FRAMEWORKS, type Framework } from "./CodeViewer";
import { ModelInspector } from "./ModelInspector";
import { Segmented } from "./ui/segmented";

type View = "code" | "inspector";

const VIEWS: { value: View; label: string }[] = [
  { value: "code", label: "Code" },
  { value: "inspector", label: "Inspector" },
];

export function RightPanel() {
  const [view, setView] = useState<View>("code");
  const [framework, setFramework] = useState<Framework>("keras");

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-rule-soft px-4">
        <Segmented label="Output" options={VIEWS} value={view} onChange={setView} />
        {view === "code" && (
          <Segmented
            label="Framework"
            options={FRAMEWORKS}
            value={framework}
            onChange={setFramework}
          />
        )}
      </div>
      <div className="min-h-0 flex-1">
        {view === "code" ? <CodeViewer framework={framework} /> : <ModelInspector />}
      </div>
    </div>
  );
}
