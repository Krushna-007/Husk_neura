/**
 * The wires between two layers. They leave from the rows of the first picture
 * and reach the rows of the second, stronger where the values are stronger.
 * Pointing at them offers insert and remove.
 */
import { memo, useMemo, useState } from "react";
import { EdgeLabelRenderer, useReactFlow, useStore, type EdgeProps } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { heatColor, strandsOf, visualFor, type Strand } from "../lib/activations/visual";
import { useUiStore } from "../lib/ui-store";
import { useNetwork } from "./NetworkContext";
import { Icon } from "./ui/icon";

/** These read all of their input for every value they give. The rest go row by row. */
const MIXES_EVERYTHING = new Set([
  "Dense", "Output", "Conv2D", "Conv1D", "Conv2DTranspose", "SeparableConv2D",
  "LSTM", "GRU", "Bidirectional", "TimeDistributed",
]);

/** Strands are drawn in a few steps of brightness, so each step is one path. */
const LEVELS = 5;
const MAX_SOURCES = 16;

interface Band {
  path: string;
  level: number;
}

function every<T>(items: T[], limit: number): T[] {
  const step = Math.max(1, items.length / limit);
  return Array.from({ length: Math.min(limit, items.length) }, (_, i) => items[Math.floor(i * step)]);
}

function bands(from: Strand[], to: Strand[], mixes: boolean, x1: number, x2: number, y1: number, y2: number): Band[] {
  const paths = Array.from({ length: LEVELS }, () => "");
  const middle = (x1 + x2) / 2;
  const join = (a: Strand, b: Strand, strength: number) => {
    const level = Math.min(LEVELS - 1, Math.floor(strength * LEVELS));
    const start = y1 + a.y;
    const end = y2 + b.y;
    paths[level] += `M${x1} ${start}C${middle} ${start} ${middle} ${end} ${x2} ${end}`;
  };
  if (mixes) {
    for (const a of every(from, MAX_SOURCES)) for (const b of to) join(a, b, a.strength * b.strength);
  } else {
    const count = Math.max(from.length, to.length);
    for (let i = 0; i < count; i++) {
      const a = from[Math.floor((i * from.length) / count)];
      const b = to[Math.floor((i * to.length) / count)];
      join(a, b, Math.min(a.strength, b.strength));
    }
  }
  return paths.flatMap((path, level) => (path ? [{ path, level }] : []));
}

export const DeletableEdge = memo(function DeletableEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  selected,
}: EdgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const { deleteElements } = useReactFlow();
  const { shapes, activations } = useNetwork();
  const openQuickAdd = useUiStore((state) => state.openQuickAdd);
  const typeOf = (nodeId: string) => (state: { nodeLookup: Map<string, { data: unknown }> }) =>
    (state.nodeLookup.get(nodeId)?.data as { type?: string } | undefined)?.type ?? "";
  const sourceType = useStore(typeOf(source));
  const targetType = useStore(typeOf(target));

  const from = useMemo(
    () => strandsOf(visualFor(sourceType, shapes.get(source)), activations.get(source)),
    [sourceType, source, shapes, activations]
  );
  const to = useMemo(
    () => strandsOf(visualFor(targetType, shapes.get(target)), activations.get(target)),
    [targetType, target, shapes, activations]
  );
  const drawn = useMemo(
    () => bands(from, to, MIXES_EVERYTHING.has(targetType), sourceX, targetX, sourceY, targetY),
    [from, to, targetType, sourceX, targetX, sourceY, targetY]
  );

  const middle = (sourceX + targetX) / 2;
  const isActive = isHovered || selected;
  const hover = {
    onMouseEnter: () => setIsHovered(true),
    onMouseLeave: () => setIsHovered(false),
  };

  return (
    <>
      <g fill="none">
        {drawn.map(({ path, level }) => (
          <path
            key={level}
            d={path}
            stroke={heatColor(0.34 + (level / LEVELS) * 0.55)}
            strokeWidth={isActive ? 1.1 : 0.7}
            opacity={(isActive ? 0.35 : 0.16) + (level / LEVELS) * 0.7}
          />
        ))}
      </g>
      <path
        {...hover}
        d={`M${sourceX} ${sourceY}C${middle} ${sourceY} ${middle} ${targetY} ${targetX} ${targetY}`}
        className="react-flow__edge-interaction"
        fill="none"
        strokeOpacity={0}
        strokeWidth={56}
      />
      <EdgeLabelRenderer>
        <div
          {...hover}
          className={cn(
            "nodrag nopan pointer-events-auto absolute flex flex-col gap-1 p-1 transition-opacity duration-150 focus-within:opacity-100",
            isActive ? "opacity-100" : "opacity-0"
          )}
          style={{
            transform: `translate(-50%, -50%) translate(${middle}px, ${(sourceY + targetY) / 2}px)`,
            zIndex: isActive ? 5 : 0,
          }}
        >
          <EdgeButton label="Insert a layer here" icon="plus" onClick={() => openQuickAdd(id)} />
          <EdgeButton
            danger
            label="Remove connection"
            icon="x"
            onClick={() => void deleteElements({ edges: [{ id }] })}
          />
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

function EdgeButton({
  label,
  icon,
  danger,
  onClick,
}: {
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
        "press grid size-7 place-items-center rounded-md bg-raised text-ink shadow-sm",
        danger ? "hover:bg-danger hover:text-on-danger" : "hover:bg-brand hover:text-on-brand"
      )}
    >
      <Icon name={icon} className="size-3.5" />
    </button>
  );
}
