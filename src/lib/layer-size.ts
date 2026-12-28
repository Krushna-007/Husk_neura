/** The space a layer takes on the stage. Known before it is drawn, so layouts can use it. */
import type { Edge, Node } from "@xyflow/react";

import { visualFor } from "./activations/visual";
import { analyseNetwork } from "./network-status";

export interface Size {
  width: number;
  height: number;
}

const NAME_CHARACTER = 8.6;
const SHAPE_CHARACTER = 7.4;
const MIN_WIDTH = 96;
/** The name, shape and settings under a layer's picture. */
export const CAPTION_HEIGHT = 92;

export function layerSize(type: string, shape?: number[]): Size {
  const { width, height } = visualFor(type, shape);
  const caption = Math.max(
    type.length * NAME_CHARACTER,
    (shape?.join(" × ").length ?? 0) * SHAPE_CHARACTER
  );
  return { width: Math.ceil(Math.max(width, caption, MIN_WIDTH)), height };
}

export function layerSizes(nodes: Node[], edges: Edge[]): Map<string, Size> {
  const { shapes } = analyseNetwork(nodes, edges);
  return new Map(
    nodes.map(({ id, data }) => [id, layerSize((data as { type: string }).type, shapes.get(id))])
  );
}
