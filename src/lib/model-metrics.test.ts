// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";
import { parseGraphToDAG } from "./dag-parser";
import { computeModelMetrics } from "./model-metrics";
import { computeShapes } from "./shape-computation";
import { getAllTemplates } from "./templates";

/** Trainable weights reported by Keras for each generated template. */
const KERAS_TOTALS = {
  "simple-classifier": 56810,
  "image-classifier-lenet": 439550,
  "text-classifier-lstm": 1465217,
  "tabular-mlp": 54593,
  "dense-autoencoder": 222384,
};

describe("model metrics", () => {
  it.each(Object.entries(KERAS_TOTALS))("counts %s like Keras", (id, total) => {
    const { nodes, edges } = getAllTemplates().find((t) => t.id === id)!.network;
    const dag = parseGraphToDAG(nodes, edges);
    const { nodeShapes } = computeShapes(dag, "(28, 28, 1)");
    const metrics = computeModelMetrics(dag.orderedNodes, dag.edgeMap, nodeShapes);
    expect(metrics.totalParams).toBe(total);
    expect(metrics.totalIsComplete).toBe(true);
  });
});
