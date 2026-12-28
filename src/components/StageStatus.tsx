/** What the network needs next, with the fix one click away. */
import { cn } from "@/lib/utils";
import type { NetworkPhase } from "../lib/network-status";
import { useGraphActions } from "../lib/use-graph-actions";
import { useNetwork } from "./NetworkContext";
import { Button } from "./ui/button";

const DOTS: Record<NetworkPhase, string> = {
  empty: "bg-ink-faint",
  building: "bg-brand",
  error: "bg-danger",
  ready: "bg-green-500",
};

export function StageStatus() {
  const { status } = useNetwork();
  const actions = useGraphActions();
  const { suggest, nodeId } = status;

  return (
    <div className="absolute left-4 top-3 flex max-w-[min(460px,calc(100%-2rem))] items-start gap-3 rounded-md bg-paper/85 max-sm:top-14">
      <span aria-hidden className={cn("mt-[7px] size-1.5 shrink-0 rounded-pill", DOTS[status.phase])} />
      <div role="status" className="min-w-0 text-[13px] leading-5">
        <p className="font-medium text-ink">{status.title}</p>
        <p className="text-ink-muted">{status.detail}</p>
      </div>
      {suggest ? (
        <Button size="sm" variant="outline" onClick={() => actions.addLayer(suggest)}>
          Add {suggest}
        </Button>
      ) : nodeId ? (
        <Button size="sm" variant="outline" onClick={() => actions.focusLayer(nodeId)}>
          Show layer
        </Button>
      ) : null}
    </div>
  );
}
