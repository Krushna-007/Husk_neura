// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The wire between two layers. Pointing at it offers insert and remove. */
import { memo, useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useReactFlow, useStore, type EdgeProps } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { useUiStore } from "../lib/ui-store";
import { Icon } from "./ui/icon";

/** React Flow lifts selected cards this high. The buttons have to stay above their ports. */
const SELECTED_CARD = 1000;

export const LayerEdge = memo(function LayerEdge({ id, selected, ...ends }: EdgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const { deleteElements } = useReactFlow();
  const openQuickAdd = useUiStore((state) => state.openQuickAdd);
  // The way in and out of a selected layer is lit too.
  const isNearSelection = useStore(
    ({ nodeLookup }) => Boolean(nodeLookup.get(ends.source)?.selected || nodeLookup.get(ends.target)?.selected)
  );
  const [path, x, y] = getSmoothStepPath({ ...ends, borderRadius: 14 });

  const isActive = isHovered || selected;
  const hover = {
    onMouseEnter: () => setIsHovered(true),
    onMouseLeave: () => setIsHovered(false),
  };

  return (
    <>
      <BaseEdge
        path={path}
        style={{
          stroke: isActive ? "var(--color-accent)" : isNearSelection ? "var(--color-ink-2)" : "var(--color-ink-faint)",
          strokeWidth: isActive || isNearSelection ? 2 : 1.5,
        }}
      />
      <path {...hover} d={path} className="react-flow__edge-interaction" fill="none" strokeOpacity={0} strokeWidth={36} />
      <EdgeLabelRenderer>
        <div
          {...hover}
          className={cn(
            "nodrag nopan pointer-events-auto absolute flex gap-1 p-1 transition-opacity duration-150 focus-within:opacity-100",
            isActive ? "opacity-100" : "opacity-0"
          )}
          style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`, zIndex: isActive ? SELECTED_CARD + 1 : 0 }}
        >
          <EdgeButton label="Insert a layer here" icon="plus" onClick={() => openQuickAdd(id)} />
          <EdgeButton danger label="Remove connection" icon="x" onClick={() => void deleteElements({ edges: [{ id }] })} />
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

function EdgeButton({ label, icon, danger, onClick }: {
  label: string;
  icon: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "press grid size-7 place-items-center rounded-md bg-raised text-ink shadow-md",
        danger ? "hover:bg-danger hover:text-on-danger" : "hover:bg-brand hover:text-on-brand"
      )}
    >
      <Icon name={icon} className="size-3.5" />
    </button>
  );
}
