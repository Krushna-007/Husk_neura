// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import type { Edge, Node } from "@xyflow/react";
import { parseGraphToDAG } from "./dag-parser";
import { getDefaultParams } from "./layers/parameters";

type Params = Record<string, unknown>;

/** Test helper: an Input node followed by a straight chain of layers. */
export function graph(input: Params, layers: Array<[type: string, params?: Params]>) {
  const all: typeof layers = [["Input", input], ...layers];
  const nodes: Node[] = all.map(([type, params], i) => ({
    id: `n${i}`,
    type: "layerNode",
    position: { x: 0, y: i * 100 },
    data: { type, params: { ...getDefaultParams(type), ...params } },
  }));
  const edges: Edge[] = nodes.slice(1).map((node, i) => ({
    id: `e${i}`,
    source: `n${i}`,
    target: node.id,
  }));
  return parseGraphToDAG(nodes, edges);
}
