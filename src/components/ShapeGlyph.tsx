// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * How big data is, drawn from its shape. An image is a stack of sheets, a
 * sequence is a grid and a row of numbers is a bar. Sizes are on a log scale,
 * so 28 and 224 both fit and still look different.
 */
import { memo } from "react";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Length for a count: grows by the same step each time the count doubles. */
const reach = (count: number, step: number, min: number, max: number) =>
  clamp(Math.log2(Math.max(1, count)) * step, min, max);

const SHIFT = 2.6;

interface Drawing {
  width: number;
  height: number;
  shapes: { x: number; y: number; width: number; height: number; opacity: number }[];
}

export function drawShape(shape: number[]): Drawing {
  if (shape.length >= 3) {
    const [rows, columns, channels] = shape;
    const sheets = clamp(Math.ceil(Math.log2(Math.max(1, channels))) + 1, 1, 8);
    const width = reach(columns, 5, 5, 40);
    const height = reach(rows, 5, 5, 40);
    const spread = (sheets - 1) * SHIFT;
    return {
      width: width + spread,
      height: height + spread,
      // Drawn from the back, so the front sheet lies on top.
      shapes: Array.from({ length: sheets }, (_, i) => ({
        x: spread - i * SHIFT, y: i * SHIFT, width, height, opacity: 0.3 + (0.7 * (i + 1)) / sheets,
      })),
    };
  }
  if (shape.length === 2) {
    const columns = clamp(Math.round(reach(shape[0], 1.2, 2, 9)), 2, 9);
    const height = reach(shape[1], 4, 6, 34);
    return {
      width: columns * 5 - 1,
      height,
      shapes: Array.from({ length: columns }, (_, i) => ({
        x: i * 5, y: 0, width: 4, height, opacity: 0.45 + (0.55 * i) / columns,
      })),
    };
  }
  const height = reach(shape[0] ?? 1, 4, 5, 48);
  return { width: 7, height, shapes: [{ x: 0, y: 0, width: 7, height, opacity: 0.9 }] };
}

export const ShapeGlyph = memo(function ShapeGlyph({ shape, scale = 1 }: { shape: number[]; scale?: number }) {
  const { width, height, shapes } = drawShape(shape);
  return (
    <svg
      aria-hidden
      className="kind-ink shrink-0"
      width={(width + 1) * scale}
      height={(height + 1) * scale}
      viewBox={`-0.5 -0.5 ${width + 1} ${height + 1}`}
    >
      {shapes.map(({ opacity, ...box }, i) => (
        <g key={i}>
          <rect {...box} rx={1} fill="var(--color-raised)" />
          <rect {...box} rx={1} fill="currentColor" fillOpacity={0.12 + opacity * 0.3} stroke="currentColor" strokeWidth={0.8} strokeOpacity={opacity} />
        </g>
      ))}
    </svg>
  );
}, (a, b) => a.scale === b.scale && a.shape.join() === b.shape.join());
