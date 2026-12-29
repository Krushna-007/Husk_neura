// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Tensor dimensions for PyTorch code generation.
 *
 * Shapes come from the same inference the canvas and the Model Inspector use,
 * following the real edges of the graph, and are then converted to PyTorch
 * axis order. There is no second set of shape rules to drift out of step.
 */

import type { DAGResult } from "./dag-parser";
import { computeShapes } from "./shape-computation";
import { toPyTorchDims } from "./pytorch-helpers";

export interface PyTorchShapeResult {
  /** Output dimensions per layer, PyTorch order, without the batch. */
  outputDims: Map<string, number[]>;
  /** Ids of the layers feeding each layer. */
  inputs: Map<string, string[]>;
  errors: Array<{ layerId: string; message: string }>;
  isValid: boolean;
}

const DEFAULT_INPUT_SHAPE = "(28, 28, 1)";

export function computePyTorchShapes(dag: DAGResult): PyTorchShapeResult {
  const { nodeShapes, errors } = computeShapes(dag, DEFAULT_INPUT_SHAPE);

  const inputs = new Map<string, string[]>();
  for (const node of dag.orderedNodes) inputs.set(node.id, []);
  for (const [source, targets] of dag.edgeMap) {
    for (const target of targets) inputs.get(target)?.push(source);
  }

  const outputDims = new Map<string, number[]>();
  for (const [id, shape] of nodeShapes) outputDims.set(id, toPyTorchDims(shape));

  return {
    outputDims,
    inputs,
    errors: errors.map(({ nodeId, message }) => ({ layerId: nodeId, message })),
    isValid: errors.length === 0,
  };
}

/** Dimensions arriving at a layer (from its first input). */
export function getInputDims(layerId: string, shapes: PyTorchShapeResult): number[] {
  const [first] = shapes.inputs.get(layerId) ?? [];
  return (first && shapes.outputDims.get(first)) || [];
}
