// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** What the network needs next, with the fix one click away. */
import { cn } from "@/lib/utils";
import { useCourseStore } from "../lib/course-store";
import type { NetworkPhase } from "../lib/network-status";
import { useGraphActions } from "../lib/use-graph-actions";
import { useNetwork } from "./NetworkContext";
import { Button } from "./ui/button";

const DOTS: Record<NetworkPhase, string> = {
  empty: "bg-ink-faint",
  building: "bg-brand",
  error: "bg-danger",
  ready: "bg-success",
};

export function StageStatus() {
  const { status } = useNetwork();
  const actions = useGraphActions();
  const allowed = useCourseStore((state) => state.allowedLayers());
  const { suggest, nodeId } = status;

  // A lesson decides what comes next, unless something is wrong.
  if (allowed && status.phase === "building" && !(suggest && allowed.includes(suggest))) return null;

  return (
    <div className="absolute left-4 top-4 z-[5] flex max-w-[min(440px,calc(100%-2rem))] items-start gap-3 rounded-lg bg-chrome py-2 pl-3.5 pr-2.5 shadow-md">
      <span aria-hidden className={cn("mt-[7px] size-1.5 shrink-0 rounded-pill", DOTS[status.phase])} />
      <div role="status" className="min-w-0 text-[13px] leading-5">
        <p className="font-medium text-ink">{status.title}</p>
        <p className="text-ink-muted">{status.detail}</p>
      </div>
      {suggest ? (
        <Button size="sm" variant="secondary" onClick={() => actions.addLayer(suggest)}>
          Add {suggest}
        </Button>
      ) : nodeId ? (
        <Button size="sm" variant="secondary" onClick={() => actions.focusLayer(nodeId)}>
          Show layer
        </Button>
      ) : null}
    </div>
  );
}
