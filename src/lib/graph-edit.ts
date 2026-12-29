// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Graph edits behind the click-to-add library, quick add and tidy.
 * Pure functions: they take a graph and return a new one.
 */
import type { Edge, Node, XYPosition } from "@xyflow/react";
import dagre from "dagre";

import type { LayerData } from "./dag-parser";
import { sizeOfNode } from "./layer-size";
import { getDefaultParams } from "./layers/parameters";
import { getTemplateById } from "./templates";

export interface Graph {
  nodes: Node[];
  edges: Edge[];
}

/** Room between two layers for the wire and its buttons. */
const GAP = 44;
/** Room between two branches. */
const BRANCH_GAP = 40;

const typeOf = (node: Node) => (node.data as LayerData).type;

let counter = 0;
const newId = (type: string) =>
  `${type.toLowerCase()}-${Date.now()}-${(counter++).toString(36)}`;

export function createLayer(
  type: string,
  position: XYPosition,
  params: Record<string, unknown> = getDefaultParams(type)
): Node {
  return { id: newId(type), type: "layerNode", position, data: { type, params } };
}

export function createEdge(source: string, target: string): Edge {
  return { id: `${source}-${target}`, source, target, type: "smoothstep" };
}

/** The box around a network. */
export function graphBounds({ nodes }: Graph) {
  const x = Math.min(...nodes.map(({ position }) => position.x));
  const y = Math.min(...nodes.map(({ position }) => position.y));
  const right = Math.max(...nodes.map((node) => node.position.x + sizeOfNode(node).width));
  const bottom = Math.max(...nodes.map((node) => node.position.y + sizeOfNode(node).height));
  return { x, y, width: right - x, height: bottom - y };
}

/** Lay the network out top to bottom. The first layer stays where it is. */
export function tidyGraph({ nodes, edges }: Graph): Node[] {
  if (nodes.length === 0) return nodes;

  const layout = new dagre.graphlib.Graph();
  layout.setGraph({ rankdir: "TB", ranksep: GAP, nodesep: BRANCH_GAP });
  layout.setDefaultEdgeLabel(() => ({}));
  nodes.forEach((node) => layout.setNode(node.id, { ...sizeOfNode(node) }));
  edges.forEach((edge) => layout.setEdge(edge.source, edge.target));
  dagre.layout(layout);

  const placed = nodes.map((node) => {
    const { x, y } = layout.node(node.id);
    const { width, height } = sizeOfNode(node);
    return { node, x: x - width / 2, y: y - height / 2 };
  });
  const first = placed.reduce((top, item) => (item.y < top.y ? item : top));
  const dx = first.node.position.x - first.x;
  const dy = first.node.position.y - first.y;
  return placed.map(({ node, x, y }) => ({
    ...node,
    position: { x: Math.round(x + dx), y: Math.round(y + dy) },
  }));
}

/** Whether the layers are where tidying would put them. */
export function isTidy(graph: Graph): boolean {
  const tidied = tidyGraph(graph);
  return graph.nodes.every(
    ({ position }, i) =>
      Math.abs(position.x - tidied[i].position.x) < 3 &&
      Math.abs(position.y - tidied[i].position.y) < 3
  );
}

/** Whether a network was laid out left to right, as files from the picture stage are. */
export function flowsAcross({ nodes, edges }: Graph): boolean {
  const byId = new Map(nodes.map((node) => [node.id, node.position]));
  const across = edges.filter(({ source, target }) => {
    const from = byId.get(source);
    const to = byId.get(target);
    return from && to && Math.abs(to.x - from.x) > Math.abs(to.y - from.y);
  });
  return edges.length > 0 && across.length > edges.length / 2;
}

/**
 * Make room after an edit. A network nobody rearranged stays tidy; one that
 * was arranged by hand stays as it was.
 */
const settle = (before: Graph, after: Graph): Graph =>
  isTidy(before) ? { ...after, nodes: tidyGraph(after) } : after;

/** Change a layer: its settings, its name, or whether it is on. */
export function patchLayer(graph: Graph, id: string, patch: Partial<LayerData>): Graph {
  return settle(graph, {
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, ...patch } } : node
    ),
  });
}

/** A fresh copy of a template with its top-left corner at `origin`. */
export function createTemplate(templateId: string, origin: XYPosition): Graph | null {
  const template = getTemplateById(templateId);
  if (!template) return null;

  const ids = new Map<string, string>();
  const nodes = template.network.nodes.map((source) => {
    const { type, params } = source.data as { type: string; params?: Record<string, unknown> };
    const node = createLayer(type, source.position, { ...getDefaultParams(type), ...params });
    ids.set(source.id, node.id);
    return node;
  });
  const edges = template.network.edges.flatMap((edge) => {
    const source = ids.get(edge.source);
    const target = ids.get(edge.target);
    return source && target ? [createEdge(source, target)] : [];
  });

  const tidied = tidyGraph({ nodes, edges });
  const { x: left, y: top } = graphBounds({ nodes: tidied, edges });
  return {
    nodes: tidied.map((node) => ({
      ...node,
      position: { x: node.position.x - left + origin.x, y: node.position.y - top + origin.y },
    })),
    edges,
  };
}

/** Where new content goes when it should not touch what is there. */
export function freeSpot(graph: Graph): XYPosition {
  if (graph.nodes.length === 0) return { x: 0, y: 0 };
  const { x, y, width } = graphBounds(graph);
  return { x: x + width + 72, y };
}

function downstreamOf(start: string, edges: Edge[]): Set<string> {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    const id = queue.pop();
    for (const edge of edges) {
      if (edge.source === id && !seen.has(edge.target)) {
        seen.add(edge.target);
        queue.push(edge.target);
      }
    }
  }
  return seen;
}

/** Whether connecting source to target would send data round in a circle. */
export function closesLoop(edges: Edge[], source: string, target: string): boolean {
  return downstreamOf(target, edges).has(source);
}

const withSelected = (nodes: Node[], added: Node): Node[] => [
  ...nodes.map((node) => (node.selected ? { ...node, selected: false } : node)),
  { ...added, selected: true },
];

/** Join two layers. */
export function connect(graph: Graph, source: string, target: string): Graph {
  const exists = graph.edges.some((edge) => edge.source === source && edge.target === target);
  if (exists || closesLoop(graph.edges, source, target)) return graph;
  const joined = { ...graph, edges: [...graph.edges, createEdge(source, target)] };
  // Putting back a wire that was removed: everything still has its place.
  return isTidy(joined) ? joined : settle(graph, joined);
}

/** The spot right under a layer. */
const spotAfter = (node: Node): XYPosition => ({
  x: node.position.x,
  y: node.position.y + sizeOfNode(node).height + GAP,
});

/** Put a layer in the middle of a connection and move what follows along. */
export function insertOnEdge(graph: Graph, edgeId: string, type: string): Graph {
  const edge = graph.edges.find(({ id }) => id === edgeId);
  const source = graph.nodes.find(({ id }) => id === edge?.source);
  if (!edge || !source) return graph;

  const added = createLayer(type, spotAfter(source));
  const edges = [
    ...graph.edges.filter(({ id }) => id !== edgeId),
    createEdge(source.id, added.id),
    createEdge(added.id, edge.target),
  ];
  const room = sizeOfNode(added).height + GAP;
  const following = downstreamOf(edge.target, graph.edges);
  const nodes = graph.nodes.map((node) =>
    following.has(node.id)
      ? { ...node, position: { x: node.position.x, y: node.position.y + room } }
      : node
  );
  return settle(graph, { nodes: withSelected(nodes, added), edges });
}

/**
 * Add a layer where it most likely belongs: after the selected layer, or at
 * the end of the network. An Output always stays last.
 */
export function addLayer(graph: Graph, type: string): Graph {
  const { nodes, edges } = graph;
  const outgoing = (id: string) => edges.filter((edge) => edge.source === id);
  const loose = (): Graph => ({
    nodes: withSelected(nodes, createLayer(type, freeSpot(graph))),
    edges,
  });

  if (nodes.length === 0 || type === "Input") return loose();

  const selected = nodes.filter((node) => node.selected);
  let anchor =
    selected.length === 1
      ? selected[0]
      : [...nodes].reverse().find((node) => outgoing(node.id).length === 0);
  // An Output belongs at the end, so follow the chain down first.
  while (type === "Output" && anchor && outgoing(anchor.id).length === 1) {
    const [next] = outgoing(anchor.id);
    anchor = nodes.find((node) => node.id === next.target);
  }
  if (!anchor) return loose();

  if (typeOf(anchor) === "Output") {
    if (type === "Output") return loose();
    const incoming = edges.find((edge) => edge.target === anchor.id);
    if (incoming) return insertOnEdge(graph, incoming.id, type);
    const before = createLayer(type, { x: anchor.position.x, y: anchor.position.y - 180 });
    return settle(graph, {
      nodes: withSelected(nodes, before),
      edges: [...edges, createEdge(before.id, anchor.id)],
    });
  }

  const next = outgoing(anchor.id);
  if (next.length === 1) return insertOnEdge(graph, next[0].id, type);

  const added = createLayer(type, spotAfter(anchor));
  // A second branch goes beside the first one.
  added.position.x += next.length * (sizeOfNode(added).width + BRANCH_GAP);
  return settle(graph, {
    nodes: withSelected(nodes, added),
    edges: [...edges, createEdge(anchor.id, added.id)],
  });
}
