// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * The network, left to right. The view moves to the layers of the current step.
 * Pointing at a map moves the spot that the guide explains.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/lib/utils";
import { COLUMNS, columnOf, FOCUS, GAP, HEIGHT, valuesOf, WIDTH, type Column, type ColumnId } from "./layout";
import { WEIGHTS, type Reading } from "./network";
import { cssColour, mapOrigin, peakOf } from "./picture";
import { PixelSheet } from "./PixelSheet";

export interface Pick {
  /** Which filter of the first and of the second convolution. */
  first: number;
  second: number;
  neuron: number;
  /** A pixel of the 28 by 28 picture. Smaller maps use the place it falls in. */
  x: number;
  y: number;
}

interface StageProps {
  reading: Reading;
  step: number;
  seeAll: boolean;
  pick: Pick;
  onPick: (change: Partial<Pick>) => void;
  onStep: (step: number) => void;
}

const LABEL = 46;

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setSize({ width: contentRect.width, height: contentRect.height })
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function Stage({ reading, step, seeAll, pick, onPick, onStep }: StageProps) {
  const [ref, size] = useSize();
  const [first, last] = FOCUS[seeAll ? 9 : step].map(columnOf);

  // Fit the layers of this step, with room for their names.
  const top = Math.min(first.y, last.y, ...COLUMNS.filter(({ x }) => x > first.x && x < last.x).map(({ y }) => y));
  const wide = last.x + last.width - first.x;
  const tall = HEIGHT - top * 2;
  const margin = size.width < 600 ? 20 : 48;
  const scale = Math.max(
    0.1,
    Math.min(2, (size.width - margin * 2) / wide, (size.height - LABEL - margin) / tall)
  );
  const x = size.width / 2 - (first.x + wide / 2) * scale;
  const y = (size.height + LABEL) / 2 - (HEIGHT / 2) * scale;
  const isInFocus = (column: Column) => column.x >= first.x && column.x <= last.x;

  return (
    <div ref={ref} className="relative h-full overflow-hidden bg-sunken">
      {size.width > 0 && (
        <div
          className="absolute left-0 top-0 origin-top-left transition-transform duration-700 ease-out-soft"
          style={{ width: WIDTH, height: HEIGHT, transform: `translate(${x}px, ${y}px) scale(${scale})` }}
        >
          <Strands reading={reading} pick={pick} step={seeAll ? 0 : step} />
          {COLUMNS.map((column) => (
            <ColumnView
              key={column.id}
              column={column}
              reading={reading}
              pick={pick}
              labelScale={1 / scale}
              isCramped={scale * (column.width + 100) < 92}
              isQuiet={!isInFocus(column)}
              isActive={isInFocus(column) && !seeAll && step !== 9}
              onPick={onPick}
              onOpen={() => onStep(column.step)}
            />
          ))}
          {!seeAll && step !== 9 && <Marks step={step} pick={pick} scale={scale} />}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- columns */

/** The pixel under the pointer: which map, and where on it. */
function placeOn({ shape, columns, scale }: Column, x: number, y: number) {
  const [height, width, maps] = shape;
  const column = Math.floor(x / scale / (width + GAP));
  const row = Math.floor(y / scale / (height + GAP));
  const map = row * columns + column;
  const px = Math.floor(x / scale) - column * (width + GAP);
  const py = Math.floor(y / scale) - row * (height + GAP);
  return map < maps && column < columns && px < width && py < height ? { map, x: px, y: py } : null;
}

const ColumnView = memo(function ColumnView({
  column, reading, pick, labelScale, isCramped, isQuiet, isActive, onPick, onOpen,
}: {
  column: Column;
  reading: Reading;
  pick: Pick;
  labelScale: number;
  isCramped: boolean;
  isQuiet: boolean;
  isActive: boolean;
  onPick: (change: Partial<Pick>) => void;
  onOpen: () => void;
}) {
  const { id, name, shape, width, height } = column;
  const tensor = valuesOf(reading, id);

  const locate = (event: PointerEvent | React.MouseEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const zoom = box.width / width;
    return { x: (event.clientX - box.left) / zoom, y: (event.clientY - box.top) / zoom };
  };
  const handleMove = (event: PointerEvent) => {
    if (!isActive || shape.length !== 3) return;
    const at = locate(event);
    const place = placeOn(column, at.x, at.y);
    const step = 28 / shape[1];
    if (place) onPick({ x: place.x * step, y: place.y * step });
  };
  const handleClick = (event: React.MouseEvent) => {
    // A click made with the keyboard has no place.
    if (!isActive || event.detail === 0) return onOpen();
    const at = locate(event);
    if (id === "dense1") return onPick({ neuron: Math.min(31, Math.floor(at.y / column.scale)) });
    const place = shape.length === 3 ? placeOn(column, at.x, at.y) : null;
    if (!place || id === "input") return;
    onPick(shape[2] === 16 ? { second: place.map } : { first: place.map });
  };
  const handleKey = (event: KeyboardEvent) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!move || !isActive) return;
    event.preventDefault();
    if (id === "dense1") return onPick({ neuron: Math.min(31, Math.max(0, pick.neuron + move[1])) });
    if (shape.length !== 3) return;
    const step = 28 / shape[1];
    const inside = (value: number) => Math.min(28 - step, Math.max(0, value));
    onPick({ x: inside(pick.x + move[0] * step), y: inside(pick.y + move[1] * step) });
  };

  return (
    <div
      className={cn("absolute transition-opacity duration-500", isQuiet && "opacity-25")}
      style={{ left: column.x, top: column.y, width, height }}
    >
      <p
        className="pointer-events-none absolute bottom-full left-1/2 whitespace-nowrap pb-2 text-center"
        style={{ transform: `translateX(-50%) scale(${labelScale})`, transformOrigin: "50% 100%" }}
      >
        {!isCramped && <span className="block text-[13px] leading-[18px] text-ink">{name}</span>}
        <span className="block font-mono text-xs leading-4 text-ink-muted">{shape.join("×")}</span>
      </p>
      <button
        type="button"
        aria-label={`${name}, ${shape.join(" by ")}`}
        onClick={handleClick}
        onPointerMove={handleMove}
        onPointerDown={handleMove}
        onKeyDown={handleKey}
        className={cn("block size-full", isActive && shape.length === 3 && "cursor-crosshair")}
      >
        {id === "output" ? (
          <Answers reading={reading} />
        ) : (
          <PixelSheet tensor={tensor} scale={column.scale} columns={column.columns} gap={GAP} />
        )}
      </button>
    </div>
  );
});

function Answers({ reading: { output, guess } }: { reading: Reading }) {
  return (
    <span className="flex size-full flex-col">
      {Array.from(output.data, (share, digit) => (
        <span key={digit} className={cn("flex flex-1 items-center gap-3 text-left", digit === guess ? "text-ink" : "text-ink-muted")}>
          <span className="w-4 font-mono text-[17px]">{digit}</span>
          <span className="h-4 flex-1">
            <span className="block h-full min-w-[2px]" style={{ width: `${share * 100}%`, background: cssColour(0.3 + share * 0.5) }} />
          </span>
          <span className="w-10 text-right font-mono text-xs">{Math.round(share * 100)}%</span>
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------- marks */

/** Frames around the part of each layer that the guide is explaining. */
function Marks({ step, pick, scale }: { step: number; pick: Pick; scale: number }) {
  const box = (id: ColumnId, map: number, x: number, y: number, side: number) => {
    const { x: left, y: top, shape, columns, scale: unit } = columnOf(id);
    const origin = mapOrigin(shape, { columns, gap: GAP }, map);
    return { key: `${id}-${side}`, left: left + (origin.x + x) * unit, top: top + (origin.y + y) * unit, width: side * unit, height: side * unit };
  };
  const { first, second, x, y } = pick;
  const [halfX, halfY] = [x >> 1, y >> 1];
  const [quarterX, quarterY] = [x >> 2, y >> 2];
  const flat = columnOf("flat");
  const place = (quarterY * 7 + quarterX) * 16 + second;
  const dense = columnOf("dense1");

  const boxes = {
    1: [box("input", 0, x, y, 1)],
    2: [box("input", 0, x - 2, y - 2, 5), box("conv1", first, 0, 0, 28), box("conv1", first, x, y, 1)],
    3: [box("conv1", first, 0, 0, 28), box("relu1", first, 0, 0, 28), box("conv1", first, x, y, 1), box("relu1", first, x, y, 1)],
    4: [box("relu1", first, 0, 0, 28), box("pool1", first, 0, 0, 14), box("relu1", first, halfX * 2, halfY * 2, 2), box("pool1", first, halfX, halfY, 1)],
    5: [box("conv2", second, 0, 0, 14), box("pool2", second, 0, 0, 7)],
    6: [
      box("pool2", second, quarterX, quarterY, 1),
      { key: "flat", left: flat.x + (place % 8) * flat.scale, top: flat.y + Math.floor(place / 8) * flat.scale, width: flat.scale, height: flat.scale },
    ],
    7: [{ key: "neuron", left: dense.x, top: dense.y + pick.neuron * dense.scale, width: dense.scale, height: dense.scale }],
  }[step];

  return boxes?.map(({ key, ...style }) => (
    <span
      key={key}
      aria-hidden
      className="pointer-events-none absolute"
      style={{ ...style, outline: `${2 / scale}px solid var(--color-accent)`, outlineOffset: 1 / scale }}
    />
  ));
}

/* ----------------------------------------------------------------- strands */

interface Strand {
  from: number;
  to: number;
  /** From -1 to 1: how much this connection adds or takes away. */
  strength: number;
}

const middleOf = (id: ColumnId, map: number) => {
  const { y, shape, columns, scale } = columnOf(id);
  return y + (mapOrigin(shape, { columns, gap: GAP }, map).y + shape[0] / 2) * scale;
};
const energyOf = ({ shape, data }: { shape: number[]; data: Float32Array }) => {
  const maps = shape[2];
  const totals = new Float32Array(maps);
  data.forEach((value, i) => (totals[i % maps] += Math.abs(value)));
  const peak = peakOf(totals);
  return Array.from(totals, (total) => total / peak);
};

/** How much each map of the first layer adds to each filter of the second. */
export function shareOfMaps(reading: Reading, filter: number): number[] {
  const { kernel } = WEIGHTS.conv2;
  const energy = energyOf(reading.pool1);
  return energy.map((amount, map) => {
    let total = 0;
    for (let i = 0; i < 9; i++) total += kernel.data[(i * 8 + map) * 16 + filter];
    return total * amount;
  });
}

/** What one neuron adds to the score of every digit. */
export const votesOf = ({ dense1 }: Reading, neuron: number) =>
  Array.from({ length: 10 }, (_, digit) => dense1.data[neuron] * WEIGHTS.dense2.kernel.data[neuron * 10 + digit]);

function scaled(strands: Strand[]): Strand[] {
  const peak = peakOf(strands.map(({ strength }) => strength));
  return strands.map((strand) => ({ ...strand, strength: strand.strength / peak }));
}

const rowTotal = ({ shape: [, width, maps], data }: Reading["pool2"], map: number, row: number) =>
  Array.from({ length: width }, (_, x) => data[(row * width + x) * maps + map]).reduce((a, b) => a + b);

/** The lines entering each layer. */
function strandsInto(reading: Reading): Partial<Record<ColumnId, Strand[]>> {
  const same = (from: ColumnId, to: ColumnId, energy: number[]) =>
    energy.map((strength, map) => ({ from: middleOf(from, map), to: middleOf(to, map), strength }));
  const flat = columnOf("flat");
  const dense = columnOf("dense1");
  const output = columnOf("output");
  const neuronY = (neuron: number) => dense.y + (neuron + 0.5) * dense.scale;
  const active = peakOf(reading.dense1.data);
  const second = energyOf(reading.conv2);

  return {
    conv1: energyOf(reading.relu1).map((strength, map) => ({ from: HEIGHT / 2, to: middleOf("conv1", map), strength })),
    relu1: same("conv1", "relu1", energyOf(reading.relu1)),
    pool1: same("relu1", "pool1", energyOf(reading.pool1)),
    conv2: scaled(second.flatMap((_, filter) =>
      shareOfMaps(reading, filter).map((strength, map) => ({ from: middleOf("pool1", map), to: middleOf("conv2", filter), strength }))
    )),
    pool2: same("conv2", "pool2", second),
    // The row goes through the maps place by place, so every map reaches every part of it.
    flat: scaled(second.flatMap((_, map) =>
      Array.from({ length: 7 }, (_, row) => ({
        from: middleOf("pool2", map),
        to: flat.y + ((row + 0.5) / 7) * flat.height,
        strength: rowTotal(reading.pool2, map, row),
      }))
    )),
    dense1: Array.from(reading.dense1.data).flatMap((value, neuron) =>
      [0, 1, 2, 3, 4, 5].map((i) => ({ from: flat.y + ((i + 0.5) / 6) * flat.height, to: neuronY(neuron), strength: (value / active) * 0.6 }))
    ),
    output: scaled(Array.from(reading.dense1.data).flatMap((_, neuron) =>
      votesOf(reading, neuron).map((strength, digit) => ({ from: neuronY(neuron), to: output.y + ((digit + 0.5) / 10) * output.height, strength }))
    )),
  };
}

/** Lines between layers, on one canvas so that drawing stays quick. */
function Strands({ reading, pick, step }: { reading: Reading; pick: Pick; step: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strands = useMemo(() => strandsInto(reading), [reading]);
  const { second, neuron } = pick;

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const sharpness = 2;
    canvas.width = WIDTH * sharpness;
    canvas.height = HEIGHT * sharpness;
    context.scale(sharpness, sharpness);
    COLUMNS.forEach((column, i) => {
      const before = COLUMNS[i - 1];
      for (const { from, to, strength } of strands[column.id] ?? []) {
        // A chosen map or neuron shows its own lines alone.
        if (step === 5 && column.id === "conv2" && to !== middleOf("conv2", second)) continue;
        if (step === 7 && column.id === "output" && from !== columnOf("dense1").y + (neuron + 0.5) * columnOf("dense1").scale) continue;
        const amount = Math.abs(strength);
        if (amount < 0.04) continue;
        const start = before.x + before.width + 6;
        const end = column.x - 6;
        const bend = (end - start) / 2;
        context.beginPath();
        context.moveTo(start, from);
        context.bezierCurveTo(start + bend, from, end - bend, to, end, to);
        context.strokeStyle = cssColour(Math.sign(strength) * (0.3 + amount * 0.4));
        context.globalAlpha = 0.12 + amount * 0.7;
        context.lineWidth = 0.6 + amount * 1.4;
        context.stroke();
      }
    });
  }, [strands, step, second, neuron]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ width: WIDTH, height: HEIGHT }} />;
}
