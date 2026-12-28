/**
 * Graph edits behind the click-to-add library, quick add and tidy.
 * Pure functions: they take a graph and return a new one.
 */
import type { Edge, Node, XYPosition } from "@xyflow/react";
import dagre from "dagre";

import { CAPTION_HEIGHT, layerSizes, type Size } from "./layer-size";
import { getDefaultParams } from "./layers/parameters";
import { getTemplateById } from "./templates";

export interface Graph {
  nodes: Node[];
  edges: Edge[];
}

/** Room between two layers for the wires. */
const GAP = 76;
/** Room between two branches, including the caption under a layer. */
const BRANCH_GAP = CAPTION_HEIGHT + 28;

const typeOf = (node: Node) => (node.data as { type: string }).type;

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

const NO_SIZE: Size = { width: 0, height: 0 };

/** The box around a network, captions included. */
export function graphBounds({ nodes, edges }: Graph) {
  const sizes = layerSizes(nodes, edges);
  const sizeOf = (node: Node) => sizes.get(node.id) ?? NO_SIZE;
  const x = Math.min(...nodes.map(({ position }) => position.x));
  const y = Math.min(...nodes.map(({ position }) => position.y));
  const right = Math.max(...nodes.map((node) => node.position.x + sizeOf(node).width));
  const bottom = Math.max(...nodes.map((node) => node.position.y + sizeOf(node).height));
  return { x, y, width: right - x, height: bottom - y + CAPTION_HEIGHT };
}

/** Lay the network out left to right. The first layer stays where it is. */
export function tidyGraph(graph: Graph): Node[] {
  const { nodes, edges } = graph;
  if (nodes.length === 0) return nodes;

  const sizes = layerSizes(nodes, edges);
  const sizeOf = (node: Node) => sizes.get(node.id) ?? NO_SIZE;
  const layout = new dagre.graphlib.Graph();
  layout.setGraph({ rankdir: "LR", ranksep: GAP, nodesep: BRANCH_GAP });
  layout.setDefaultEdgeLabel(() => ({}));
  // Dagre writes into what it is given, so each layer gets its own copy.
  nodes.forEach((node) => layout.setNode(node.id, { ...sizeOf(node) }));
  edges.forEach((edge) => layout.setEdge(edge.source, edge.target));
  dagre.layout(layout);

  const placed = nodes.map((node) => {
    const { x, y } = layout.node(node.id);
    const { width, height } = sizeOf(node);
    return { node, x: x - width / 2, middle: y, height };
  });
  const first = placed.reduce((left, item) => (item.x < left.x ? item : left));
  const dx = first.node.position.x - first.x;
  const dy = first.node.position.y + first.height / 2 - first.middle;
  return placed.map(({ node, x, middle, height }) => ({
    ...node,
    position: { x: Math.round(x + dx), y: Math.round(middle + dy - height / 2) },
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

/** Whether a network was laid out top to bottom, as older files are. */
export function flowsDown({ nodes, edges }: Graph): boolean {
  const byId = new Map(nodes.map((node) => [node.id, node.position]));
  const down = edges.filter(({ source, target }) => {
    const from = byId.get(source);
    const to = byId.get(target);
    return from && to && Math.abs(to.y - from.y) > Math.abs(to.x - from.x);
  });
  return edges.length > 0 && down.length > edges.length / 2;
}

/** Layers that got taller or shorter keep their middle where it was. */
export function keepMiddles(before: Graph, after: Graph): Graph {
  const was = layerSizes(before.nodes, before.edges);
  const is = layerSizes(after.nodes, after.edges);
  return {
    ...after,
    nodes: after.nodes.map((node) => {
      const growth = (is.get(node.id)?.height ?? 0) - (was.get(node.id)?.height ?? 0);
      if (!was.has(node.id) || growth === 0) return node;
      return { ...node, position: { x: node.position.x, y: node.position.y - growth / 2 } };
    }),
  };
}

/**
 * Make room after an edit. A network nobody rearranged stays tidy; one that
 * was arranged by hand stays as it was.
 */
function settle(before: Graph, after: Graph): Graph {
  return isTidy(before) ? { ...after, nodes: tidyGraph(after) } : keepMiddles(before, after);
}

/** Change the settings of one layer. */
export function setParams(graph: Graph, id: string, params: Record<string, unknown>): Graph {
  return settle(graph, {
    ...graph,
    nodes: graph.nodes.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, params } } : node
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
  const { x, y, height } = graphBounds(graph);
  return { x, y: y + height + 48 };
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

/** Join two layers. Pictures appear as data reaches them, so make room. */
export function connect(graph: Graph, source: string, target: string): Graph {
  const exists = graph.edges.some((edge) => edge.source === source && edge.target === target);
  if (exists || closesLoop(graph.edges, source, target)) return graph;
  const joined = { ...graph, edges: [...graph.edges, createEdge(source, target)] };
  // Putting back a wire that was removed: everything still has its place.
  const inPlace = keepMiddles(graph, joined);
  return isTidy(inPlace) ? inPlace : settle(graph, joined);
}

/** The spot right after a layer, level with its middle. */
const spotAfter = (node: Node, { width, height }: Size): XYPosition => ({
  x: node.position.x + width + GAP,
  y: node.position.y + height / 2,
});

/** Put a layer in the middle of a connection and move what follows along. */
export function insertOnEdge(graph: Graph, edgeId: string, type: string): Graph {
  const edge = graph.edges.find(({ id }) => id === edgeId);
  const source = graph.nodes.find(({ id }) => id === edge?.source);
  if (!edge || !source) return graph;

  const sizes = layerSizes(graph.nodes, graph.edges);
  const added = createLayer(type, spotAfter(source, sizes.get(source.id) ?? NO_SIZE));
  const edges = [
    ...graph.edges.filter(({ id }) => id !== edgeId),
    createEdge(source.id, added.id),
    createEdge(added.id, edge.target),
  ];
  const size = layerSizes([...graph.nodes, added], edges).get(added.id) ?? NO_SIZE;
  added.position.y -= size.height / 2;

  const following = downstreamOf(edge.target, graph.edges);
  const nodes = graph.nodes.map((node) =>
    following.has(node.id)
      ? { ...node, position: { x: node.position.x + size.width + GAP, y: node.position.y } }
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
    const before = createLayer(type, { x: anchor.position.x - 240, y: anchor.position.y });
    return settle(graph, {
      nodes: withSelected(nodes, before),
      edges: [...edges, createEdge(before.id, anchor.id)],
    });
  }

  const next = outgoing(anchor.id);
  if (next.length === 1) return insertOnEdge(graph, next[0].id, type);

  const size = layerSizes(nodes, edges).get(anchor.id) ?? NO_SIZE;
  const added = createLayer(type, spotAfter(anchor, size));
  const joined = [...edges, createEdge(anchor.id, added.id)];
  const { height } = layerSizes([...nodes, added], joined).get(added.id) ?? NO_SIZE;
  added.position.y += next.length * (height + BRANCH_GAP) - height / 2;
  return settle(graph, { nodes: withSelected(nodes, added), edges: joined });
}
