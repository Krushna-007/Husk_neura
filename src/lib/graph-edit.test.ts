// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import {
  addLayer,
  closesLoop,
  connect,
  createTemplate,
  flowsAcross,
  insertOnEdge,
  isTidy,
  patchLayer,
  tidyGraph,
  type Graph,
} from "./graph-edit";

const empty: Graph = { nodes: [], edges: [] };
const build = (...types: string[]) => types.reduce(addLayer, empty);
const typeOf = (node?: Node) => (node?.data as { type: string } | undefined)?.type;

/** Layer types in the order they are wired. */
function chain({ nodes, edges }: Graph): (string | undefined)[] {
  let current = nodes.find((n) => !edges.some((e: Edge) => e.target === n.id));
  const order = [];
  while (current) {
    order.push(typeOf(current));
    const edge = edges.find((e) => e.source === current?.id);
    current = nodes.find((n) => n.id === edge?.target);
  }
  return order;
}

describe("addLayer", () => {
  it("wires each new layer after the last one", () => {
    expect(chain(build("Input", "Flatten", "Dense"))).toEqual(["Input", "Flatten", "Dense"]);
  });

  it("keeps Output last", () => {
    expect(chain(build("Input", "Output", "Dense"))).toEqual(["Input", "Dense", "Output"]);
  });

  it("adds after the selected layer", () => {
    const graph = build("Input", "Flatten", "Dense");
    const nodes = graph.nodes.map((n) => ({ ...n, selected: typeOf(n) === "Input" }));
    expect(chain(addLayer({ ...graph, nodes }, "Dropout"))).toEqual([
      "Input", "Dropout", "Flatten", "Dense",
    ]);
  });

  it("sends an Output to the end even when an earlier layer is selected", () => {
    const graph = build("Input", "Flatten", "Dense");
    const nodes = graph.nodes.map((n) => ({ ...n, selected: typeOf(n) === "Input" }));
    expect(chain(addLayer({ ...graph, nodes }, "Output")).at(-1)).toBe("Output");
  });

  it("leaves a second Input unconnected", () => {
    const graph = build("Input", "Dense", "Input");
    expect(graph.edges).toHaveLength(1);
  });

  it("selects only the new layer", () => {
    const graph = build("Input", "Dense");
    expect(graph.nodes.filter((n) => n.selected).map(typeOf)).toEqual(["Dense"]);
  });
});

describe("insertOnEdge", () => {
  it("splits the connection and moves what follows along", () => {
    const graph = build("Input", "Output");
    const before = graph.nodes[1].position.y;
    const next = insertOnEdge(graph, graph.edges[0].id, "Dense");
    expect(chain(next)).toEqual(["Input", "Dense", "Output"]);
    expect(next.nodes[1].position.y).toBeGreaterThan(before);
  });
});

describe("closesLoop", () => {
  it("allows skips forward and refuses the way back", () => {
    const { nodes, edges } = build("Input", "Dense", "Output");
    const [a, , c] = nodes.map((n) => n.id);
    expect(closesLoop(edges, a, c)).toBe(false);
    expect(closesLoop(edges, c, a)).toBe(true);
    expect(closesLoop(edges, a, a)).toBe(true);
  });
});

describe("tidyGraph", () => {
  it("puts every layer below the one that feeds it", () => {
    const graph = build("Input", "Dense", "Output");
    const nodes = graph.nodes.map((n) => ({ ...n, position: { x: 0, y: 0 } }));
    const [a, b, c] = tidyGraph({ ...graph, nodes }).map((n) => n.position.y);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });
});

describe("staying tidy", () => {
  it("keeps a network tidy while it is built and edited", () => {
    const graph = build("Input", "MaxPool2D", "Flatten", "Dense", "Output");
    expect(isTidy(graph)).toBe(true);
    const pool = graph.nodes.find((n) => typeOf(n) === "MaxPool2D")!;
    // A second row of settings makes the card taller.
    const params = { ...(pool.data.params as object), strides: "(2,2)" };
    const edited = patchLayer(graph, pool.id, { params });
    expect(isTidy(edited)).toBe(true);
    expect(edited.nodes.at(-1)!.position.y).toBeGreaterThan(graph.nodes.at(-1)!.position.y);
  });

  it("leaves a network arranged by hand where it is", () => {
    const graph = build("Input", "Flatten", "Dense");
    const nodes = graph.nodes.map((n, i) => ({ ...n, position: { x: i * 400, y: i * 150 } }));
    const patch = { params: { units: 8 } };
    const [input, , dense] = patchLayer({ ...graph, nodes }, nodes[2].id, patch).nodes;
    expect(input.position).toEqual({ x: 0, y: 0 });
    expect(dense.position.x).toBe(800);
  });

  it("puts a removed wire back without moving anything", () => {
    const graph = build("Input", "Conv2D", "Flatten", "Output");
    const [{ source, target }, ...edges] = graph.edges;
    const again = connect({ ...graph, edges }, source, target);
    expect(again.edges).toHaveLength(3);
    expect(again.nodes).toEqual(graph.nodes);
    expect(connect(again, source, target)).toBe(again);
    expect(connect(again, target, source)).toBe(again);
  });

  it("recognises files that were laid out left to right", () => {
    const graph = build("Input", "Dense", "Output");
    expect(flowsAcross(graph)).toBe(false);
    const nodes = graph.nodes.map((n, i) => ({ ...n, position: { x: i * 300, y: 0 } }));
    expect(flowsAcross({ ...graph, nodes })).toBe(true);
  });
});

describe("createTemplate", () => {
  it("copies a template with new ids at the requested spot", () => {
    const first = createTemplate("simple-classifier", { x: 500, y: 40 });
    const second = createTemplate("simple-classifier", { x: 500, y: 40 });
    expect(Math.min(...first!.nodes.map((n) => n.position.x))).toBe(500);
    expect(first!.edges.length).toBe(first!.nodes.length - 1);
    expect(first!.nodes[0].id).not.toBe(second!.nodes[0].id);
  });
});
