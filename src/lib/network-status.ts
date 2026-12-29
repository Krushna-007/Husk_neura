// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * What the network on the stage computes to, and what it still needs.
 * One analysis feeds the stage, the Inspector and the status.
 */
import type { Edge, Node } from "@xyflow/react";

import { activeGraph, parseGraphToDAG, type LayerData } from "./dag-parser";
import { getLayerDefinition } from "./layer-definitions";
import { computeModelMetrics, formatCount, type ModelMetrics } from "./model-metrics";
import { computeShapes } from "./shape-computation";

export type NetworkPhase = "empty" | "building" | "error" | "ready";

export interface NetworkStatus {
  phase: NetworkPhase;
  title: string;
  detail: string;
  /** The layer to look at. */
  nodeId?: string;
  /** The layer type that would fix it. */
  suggest?: string;
}

export interface Network {
  shapes: Map<string, number[]>;
  /** The shapes arriving at each layer. */
  inputs: Map<string, number[][]>;
  metrics: ModelMetrics | null;
  /** Layers that still miss a connection. */
  loose: Set<string>;
  status: NetworkStatus;
}

const DEFAULT_INPUT_SHAPE = "28,28,1";

const typeOf = (node: Node) => (node.data as LayerData).type;
/** The name someone gave a layer, or its type. */
const nameOf = (node: Node) => (node.data as LayerData).name?.trim() || typeOf(node);

function inputShapeOf(nodes: Node[]): string {
  const input = nodes.find((node) => typeOf(node) === "Input");
  const params = (input?.data as { params?: Record<string, unknown> })?.params;
  const shape = params && getLayerDefinition("Input")?.computeShape([], params);
  return shape ? shape.join(",") : DEFAULT_INPUT_SHAPE;
}

export function analyseNetwork(allNodes: Node[], allEdges: Edge[]): Network {
  const { nodes, edges } = activeGraph(allNodes, allEdges);
  const loose = new Set<string>();
  const network: Omit<Network, "status"> = { shapes: new Map(), inputs: new Map(), metrics: null, loose };

  if (nodes.length === 0) {
    return {
      ...network,
      status: { phase: "empty", title: "Nothing here yet", detail: "Pick a template or add an Input layer." },
    };
  }

  const dag = parseGraphToDAG(nodes, edges);
  if (!dag.isValid) {
    return {
      ...network,
      status: {
        phase: "error",
        title: "The network loops back on itself",
        detail: "Remove one connection so data only flows forward.",
      },
    };
  }

  const { errors, nodeShapes } = computeShapes(dag, inputShapeOf(nodes));
  network.shapes = nodeShapes;
  network.metrics = computeModelMetrics(dag.orderedNodes, dag.edgeMap, nodeShapes);

  for (const { source, target } of edges) {
    const shape = nodeShapes.get(source);
    if (shape) network.inputs.set(target, [...(network.inputs.get(target) ?? []), shape]);
  }

  const fed = new Set(edges.map((edge) => edge.target));
  const feeding = new Set(edges.map((edge) => edge.source));
  const unfed = nodes.filter((node) => typeOf(node) !== "Input" && !fed.has(node.id));
  unfed.forEach((node) => loose.add(node.id));

  const status = ((): NetworkStatus => {
    if (!nodes.some((node) => typeOf(node) === "Input")) {
      return {
        phase: "building",
        title: "Add an Input layer",
        detail: "It sets the shape of the data coming in.",
        suggest: "Input",
      };
    }
    if (unfed.length > 0) {
      return {
        phase: "building",
        title: `Connect ${nameOf(unfed[0])}`,
        detail: "Drag from the bottom of a layer to the top of this one.",
        nodeId: unfed[0].id,
      };
    }
    if (errors.length > 0) {
      const node = nodes.find(({ id }) => id === errors[0].nodeId);
      return {
        phase: "error",
        title: node ? `${nameOf(node)} does not fit` : "The input shape is not valid",
        detail: errors[0].message,
        nodeId: node?.id,
      };
    }
    if (!nodes.some((node) => typeOf(node) === "Output")) {
      return {
        phase: "building",
        title: "Finish with an Output layer",
        detail: "It decides what the network predicts.",
        suggest: "Output",
      };
    }
    const dangling = nodes.find((node) => typeOf(node) !== "Output" && !feeding.has(node.id));
    if (dangling) {
      return {
        phase: "building",
        title: `${nameOf(dangling)} leads nowhere`,
        detail: "Connect it to the next layer.",
        nodeId: dangling.id,
      };
    }
    const total = network.metrics?.totalParams ?? 0;
    return {
      phase: "ready",
      title: "Ready to train",
      detail: `${nodes.length} layers, ${formatCount(total)} parameters.`,
    };
  })();

  return { ...network, status };
}
