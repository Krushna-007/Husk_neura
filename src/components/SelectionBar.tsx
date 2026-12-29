// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** What can be done with several layers at once. One layer has its panel for this. */
import { useFlowStore } from "../lib/flow-store";
import { useGraphActions } from "../lib/use-graph-actions";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export function SelectionBar() {
  const nodes = useFlowStore((state) => state.nodes);
  const setNodes = useFlowStore((state) => state.setNodes);
  const actions = useGraphActions();
  const chosen = nodes.filter((node) => node.selected);
  if (chosen.length < 2) return null;

  const ids = chosen.map(({ id }) => id);
  // A network always needs its way in and its way out.
  const canTurnOff = chosen.filter(({ data }) => data.type !== "Input" && data.type !== "Output").map(({ id }) => id);
  const areOff = chosen.every(({ id, data }) => data.off || !canTurnOff.includes(id));
  const toggle = () =>
    setNodes(nodes.map((node) => (canTurnOff.includes(node.id) ? { ...node, data: { ...node.data, off: !areOff } } : node)));

  return (
    <div role="toolbar" aria-label="Selected layers" className="absolute bottom-[72px] left-1/2 z-[5] flex -translate-x-1/2 animate-rise items-center rounded-lg bg-chrome p-1 shadow-md">
      <span className="whitespace-nowrap px-3 text-[13px] tabular-nums text-ink-2">{chosen.length} layers</span>
      <Button variant="ghost" size="sm" onClick={() => actions.duplicate(ids)}>
        <Icon name="copy" />
        Duplicate
      </Button>
      {canTurnOff.length > 0 && (
        <Button variant="ghost" size="sm" onClick={toggle}>
          <Icon name={areOff ? "eye" : "eye-off"} />
          {areOff ? "Turn on" : "Turn off"}
        </Button>
      )}
      <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => actions.remove(ids)}>
        <Icon name="trash-2" />
        Delete
      </Button>
    </div>
  );
}
