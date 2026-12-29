// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * One small drawing per layer type, showing what it does to its input.
 * Solid marks are what the layer works on or gives; faint ones are the rest.
 */
import { memo, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { kindStyle } from "../lib/categories";

const FAINT = 0.38;

/** A grid of small squares. `lit` says how strongly each one is drawn. */
function Cells({
  x, y, columns, rows, size, gap = 1, lit = () => 1,
}: {
  x: number; y: number; columns: number; rows: number; size: number; gap?: number;
  lit?: (column: number, row: number) => number;
}) {
  return (
    <g fill="currentColor" stroke="none">
      {Array.from({ length: columns * rows }, (_, i) => {
        const column = i % columns;
        const row = Math.floor(i / columns);
        const opacity = lit(column, row);
        return opacity === 0 ? null : (
          <rect key={i} x={x + column * (size + gap)} y={y + row * (size + gap)} width={size} height={size} rx={0.6} opacity={opacity} />
        );
      })}
    </g>
  );
}

const dots = (points: [number, number][], radius = 1.7) =>
  points.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={radius} fill="currentColor" stroke="none" />);

const loop = <path d="M8 7.5h8a4.5 4.5 0 0 1 0 9H8a4.5 4.5 0 0 1-3.6-7.2M8 5v5" />;

const GLYPHS: Record<string, ReactNode> = {
  Input: <><rect x="3" y="11" width="18" height="10" rx="1.5" opacity={FAINT} /><path d="M12 3v12m-4-4 4 4 4-4" /></>,
  Output: <g strokeWidth="2.6"><path d="M4 6h5M4 18h7" opacity={FAINT} /><path d="M4 12h16" /></g>,
  Dense: (
    <>
      <path d="M6 5 18 8.5M6 5l12 7M6 5l12 10.5M6 12l12-3.5M6 12h12M6 12l12 3.5M6 19 18 8.5M6 19l12-7M6 19l12-3.5" strokeWidth="0.8" opacity={0.55} />
      {dots([[6, 5], [6, 12], [6, 19], [18, 8.5], [18, 15.5]], 2)}
    </>
  ),
  Activation: <><path d="M3 21h18M12 3v18" opacity={FAINT} /><path d="M3 16h9l8-11" strokeWidth="2" /></>,
  Conv2D: <><Cells x={3} y={3} columns={4} rows={4} size={3.75} lit={(c, r) => (c < 2 && r < 2 ? 1 : FAINT)} /><rect x="1.6" y="1.6" width="11.4" height="11.4" rx="1" /></>,
  Conv1D: <><Cells x={2} y={10} columns={5} rows={1} size={3.2} lit={(c) => (c > 0 && c < 4 ? 1 : FAINT)} /><rect x="4.8" y="7.6" width="14" height="8" rx="1" /></>,
  Conv2DTranspose: <><Cells x={2.5} y={2.5} columns={1} rows={1} size={5} /><path d="m9 9 2.4 2.4" /><Cells x={12} y={12} columns={2} rows={2} size={4.2} lit={() => 0.7} /></>,
  SeparableConv2D: <><rect x="8.5" y="3" width="12.5" height="12.5" rx="1.2" opacity={FAINT} /><rect x="5.7" y="5.8" width="12.5" height="12.5" rx="1.2" opacity={0.6} /><rect x="3" y="8.5" width="12.5" height="12.5" rx="1.2" /><Cells x={5.4} y={10.9} columns={1} rows={1} size={4} /></>,
  ZeroPadding2D: <><rect x="2.5" y="2.5" width="19" height="19" rx="1.5" strokeDasharray="2.4 2.2" opacity={0.7} /><Cells x={7.5} y={7.5} columns={2} rows={2} size={4} /></>,
  Cropping2D: <><Cells x={7.5} y={7.5} columns={2} rows={2} size={4} /><path d="M7 2.5v4.2H2.5M17 2.5v4.2h4.5M7 21.5v-4.2H2.5M17 21.5v-4.2h4.5" /></>,
  MaxPool2D: <><Cells x={2.5} y={5.5} columns={2} rows={2} size={5.4} lit={(c, r) => (c === 1 && r === 0 ? 1 : 0.3)} /><path d="M16.2 9.8 18.6 12l-2.4 2.2" /><Cells x={19.6} y={9.9} columns={1} rows={1} size={3.6} /></>,
  AveragePooling2D: <><Cells x={2.5} y={5.5} columns={2} rows={2} size={5.4} lit={(c, r) => 0.3 + (c + r * 2) * 0.2} /><path d="M16.2 9.8 18.6 12l-2.4 2.2" /><Cells x={19.6} y={9.9} columns={1} rows={1} size={3.6} lit={() => 0.6} /></>,
  GlobalAveragePooling2D: <><rect x="3" y="3" width="18" height="18" rx="1.5" opacity={0.6} /><path d="m6 6 3.6 3.6M18 6l-3.6 3.6M6 18l3.6-3.6M18 18l-3.6-3.6" opacity={0.7} />{dots([[12, 12]], 2.4)}</>,
  Flatten: <><Cells x={6.6} y={2.5} columns={3} rows={3} size={3} lit={() => 0.55} /><Cells x={2} y={18} columns={6} rows={1} size={2.6} /></>,
  ReshapeFlat: <><Cells x={2} y={4} columns={6} rows={1} size={2.6} lit={() => 0.55} /><path d="M12 9v3.6m-2-1.6 2 2 2-2" /><Cells x={2} y={17.5} columns={6} rows={1} size={2.6} /></>,
  Reshape: <><rect x="3" y="3" width="7" height="18" rx="1.2" opacity={0.6} /><rect x="13" y="13.5" width="8.5" height="7.5" rx="1.2" /><path d="M13 7h5v3.5m-2-1.8 2 2 2-2" /></>,
  Permute: <><path d="M4 8.5h14m-3.4-3.6L18.2 8.5l-3.6 3.6" /><path d="M20 16H6m3.4-3.6L5.8 16l3.6 3.6" opacity={0.6} /></>,
  Merge: <><path d="M5 3v3.5c0 4 7 3.5 7 8M19 3v3.5c0 4-7 3.5-7 8V21" /></>,
  Dropout: <Cells x={3} y={3} columns={4} rows={4} size={3.75} lit={(c, r) => ([1, 6, 8, 11, 14].includes(r * 4 + c) ? 0.14 : 1)} />,
  SpatialDropout2D: <><rect x="9" y="3" width="12" height="12" rx="1.2" /><rect x="6" y="6" width="12" height="12" rx="1.2" strokeDasharray="1.6 2.2" opacity={0.6} /><rect x="3" y="9" width="12" height="12" rx="1.2" /></>,
  BatchNormalization: <><path d="M3 20h18" opacity={FAINT} /><path d="M3 19c5 0 5-14 9-14s4 14 9 14" /><path d="M12 5v15" strokeDasharray="1.8 2" opacity={0.6} /></>,
  LayerNormalization: <g strokeWidth="2.4"><path d="M4 5.5h16" opacity={FAINT} /><path d="M4 12h16" /><path d="M4 18.5h16" opacity={FAINT} /></g>,
  GaussianNoise: <path d="M2.5 13 5 9l2 6 2.4-10L12 19l2.2-9 2 5 2-7 1.6 6 1.7-2" />,
  Embedding: <><Cells x={2.5} y={4} columns={1} rows={3} size={4} gap={2} lit={(_, r) => (r === 1 ? 1 : FAINT)} /><path d="M8.2 12h2.4" /><Cells x={12} y={10.4} columns={3} rows={1} size={2.8} lit={(c) => 1 - c * 0.28} /></>,
  LSTM: <>{loop}<Cells x={10} y={10.2} columns={2} rows={1} size={3.4} /></>,
  GRU: <>{loop}{dots([[13, 12]], 2)}</>,
  Bidirectional: <><path d="M3 8h17m-3.4-3.4L20 8l-3.4 3.4" /><path d="M21 16H4m3.4-3.4L4 16l3.4 3.4" /></>,
  TimeDistributed: <><rect x="2" y="7.5" width="5.4" height="9" rx="1" /><rect x="9.3" y="7.5" width="5.4" height="9" rx="1" /><rect x="16.6" y="7.5" width="5.4" height="9" rx="1" /><path d="M4.7 3.2v2M12 3.2v2M19.3 3.2v2M4.7 18.8v2M12 18.8v2M19.3 18.8v2" opacity={0.6} /></>,
};

interface LayerGlyphProps {
  type: string;
  /** Without the tile behind it. */
  bare?: boolean;
  className?: string;
}

export const LayerGlyph = memo(function LayerGlyph({ type, bare, className }: LayerGlyphProps) {
  return (
    <span
      aria-hidden
      style={kindStyle(type)}
      className={cn("grid shrink-0 place-items-center", bare ? "kind-ink size-5" : "kind-tile size-9 rounded-md", className)}
    >
      <svg viewBox="0 0 24 24" className={bare ? "size-full" : "size-[58%]"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[type]}
      </svg>
    </span>
  );
});
