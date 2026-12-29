// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/**
 * DAG Parser for Neural Network Graph Structures
 *
 * Converts visual flow graphs into topologically sorted layer objects
 * for neural network code generation.
 */

import type { Node, Edge } from "@xyflow/react";
import type { LayerParams } from "./layers/parameters";
import graphlib from "graphlib";

export interface LayerObject {
  id: string;
  type: string;
  params: LayerParams;
  varName: string;
  /** The name someone gave this layer, ready to use in Python. */
  name?: string;
}

/** What a layer on the canvas carries. */
export interface LayerData extends Record<string, unknown> {
  type: string;
  params?: Record<string, unknown>;
  /** A name of its own, used in the code. */
  name?: string;
  /** Turned off: it stays on the canvas, and data passes it by. */
  off?: boolean;
}

export interface DAGResult {
  orderedNodes: LayerObject[];
  edgeMap: Map<string, string[]>;
  isValid: boolean;
  errors: string[];
}

function convertToLayerParams(params: Record<string, unknown>): LayerParams {
  const result: LayerParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      result[key] = value;
    } else if (value != null) {
      result[key] = String(value);
    }
  }
  return result;
}

/** Words that would break the generated Python, or hide something it needs. */
const RESERVED = new Set([
  "and", "as", "assert", "async", "await", "break", "class", "continue", "def", "del", "elif",
  "else", "except", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda",
  "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
  "false", "none", "true", "x", "nn", "np", "tf", "torch", "model", "inputs", "self", "super",
  "print", "sum", "range", "train", "eval", "forward", "parameters", "modules", "children",
  "apply", "to", "cpu", "cuda", "half", "float", "double", "type", "training", "register_buffer",
  "buffers", "state_dict", "zero_grad", "share_memory", "compile", "call",
]);

/** "Edge finder 2" -> "edge_finder_2". Empty when nothing usable is left. */
export function toPythonName(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!plain) return "";
  if (/^\d/.test(plain)) return `layer_${plain}`;
  return RESERVED.has(plain) ? `${plain}_layer` : plain;
}

/**
 * The network without the layers that are turned off. What fed such a layer
 * feeds whatever came after it.
 */
export function activeGraph(nodes: Node[], edges: Edge[]): { nodes: Node[]; edges: Edge[] } {
  const isOff = (node: Node) => (node.data as LayerData).off === true;
  if (!nodes.some(isOff)) return { nodes, edges };

  let links = edges.map(({ source, target }) => ({ source, target }));
  for (const { id } of nodes.filter(isOff)) {
    const before = links.filter(({ target }) => target === id);
    const after = links.filter(({ source }) => source === id);
    links = links.filter(({ source, target }) => source !== id && target !== id);
    for (const { source } of before) {
      for (const { target } of after) {
        if (!links.some((link) => link.source === source && link.target === target)) {
          links.push({ source, target });
        }
      }
    }
  }
  return {
    nodes: nodes.filter((node) => !isOff(node)),
    edges: links.map((link) => ({ ...link, id: `${link.source}-${link.target}` })),
  };
}

function generateVariableNames(
  orderedNodeIds: string[],
  nodeMap: Map<string, Node>
): Map<string, string> {
  const varNames = new Map<string, string>();
  const used = new Set<string>();
  const claim = (base: string): string => {
    let name = base;
    for (let i = 1; used.has(name); i++) name = `${base}_${i}`;
    used.add(name);
    return name;
  };
  const dataOf = (id: string) => {
    const node = nodeMap.get(id);
    if (!node) throw new Error(`Node '${id}' not found`);
    return node.data as LayerData;
  };

  // Chosen names go first, so a default name never takes one.
  const given = orderedNodeIds.filter((id) => toPythonName(dataOf(id).name ?? ""));
  given.forEach((id) => varNames.set(id, claim(toPythonName(dataOf(id).name!))));
  for (const id of orderedNodeIds) {
    if (!varNames.has(id)) varNames.set(id, claim(dataOf(id).type.toLowerCase()));
  }

  return varNames;
}

export function parseGraphToDAG(allNodes: Node[], allEdges: Edge[]): DAGResult {
  const { nodes, edges } = activeGraph(allNodes, allEdges);
  const errors: string[] = [];

  if (nodes.length === 0) {
    return {
      orderedNodes: [],
      edgeMap: new Map(),
      isValid: false,
      errors: ["Network must have at least one layer"],
    };
  }

  const graph = new graphlib.Graph({ directed: true });
  const nodeMap = new Map<string, Node>();

  // Build graph structure
  nodes.forEach((node) => {
    nodeMap.set(node.id, node);
    graph.setNode(node.id);
  });

  edges.forEach((edge) => {
    graph.setEdge(edge.source, edge.target);
  });

  // Validate structure
  const inputNodes = nodes.filter(
    (node) => graph.inEdges(node.id)?.length === 0
  );
  const outputNodes = nodes.filter(
    (node) => graph.outEdges(node.id)?.length === 0
  );

  if (inputNodes.length === 0)
    errors.push("Network must have at least one Input layer");
  if (outputNodes.length === 0)
    errors.push("Network must have at least one Output layer");
  if (!graphlib.alg.isAcyclic(graph))
    errors.push("Network contains cycles - DAG structure required");

  if (errors.length > 0) {
    return { orderedNodes: [], edgeMap: new Map(), isValid: false, errors };
  }

  // Generate ordered nodes with variable names
  const topologicalOrder = graphlib.alg.topsort(graph);
  const varNames = generateVariableNames(topologicalOrder, nodeMap);

  const orderedNodes: LayerObject[] = topologicalOrder.map((nodeId: string) => {
    const node = nodeMap.get(nodeId)!;
    const nodeData = node.data as LayerData;
    const varName = varNames.get(nodeId)!;

    return {
      id: node.id,
      type: nodeData.type,
      params: convertToLayerParams(nodeData.params || {}),
      varName,
      name: toPythonName(nodeData.name ?? "") ? varName : undefined,
    };
  });

  // Build edge map
  const edgeMap = new Map<string, string[]>();
  nodes.forEach((node) => {
    const outgoingEdges = graph.outEdges(node.id) || [];
    const targets = outgoingEdges.map((edge: { w: string }) => edge.w);
    edgeMap.set(node.id, targets);
  });

  return { orderedNodes, edgeMap, isValid: true, errors: [] };
}
