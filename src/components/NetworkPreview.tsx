// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** A whole network in one line: the size of the data after every layer. */
import { memo, useMemo } from "react";

import { kindStyle } from "../lib/categories";
import { parseGraphToDAG } from "../lib/dag-parser";
import { analyseNetwork } from "../lib/network-status";
import type { NetworkTemplate } from "../lib/templates";
import { drawShape, ShapeGlyph } from "./ShapeGlyph";

interface NetworkPreviewProps {
  network: NetworkTemplate["network"];
  width: number;
  height: number;
  /** The largest a drawing may get. */
  maxScale?: number;
}

const GAP = 7;

export const NetworkPreview = memo(function NetworkPreview({ network, width, height, maxScale = 1 }: NetworkPreviewProps) {
  const layers = useMemo(() => {
    const { shapes } = analyseNetwork(network.nodes, network.edges);
    return parseGraphToDAG(network.nodes, network.edges).orderedNodes.flatMap(({ id, type }) => {
      const shape = shapes.get(id);
      return shape ? [{ id, type, shape }] : [];
    });
  }, [network]);

  const drawings = layers.map(({ shape }) => drawShape(shape));
  const across = drawings.reduce((total, drawing) => total + drawing.width + 1, 0);
  const tallest = Math.max(1, ...drawings.map((drawing) => drawing.height + 1));
  const room = width - GAP * Math.max(0, layers.length - 1);
  const scale = Math.max(0.2, Math.min(maxScale, room / Math.max(1, across), height / tallest));

  return (
    <span aria-hidden className="flex shrink-0 items-center" style={{ height, gap: GAP }}>
      {layers.map(({ id, type, shape }) => (
        <span key={id} style={kindStyle(type)}>
          <ShapeGlyph shape={shape} scale={scale} />
        </span>
      ))}
    </span>
  );
});
