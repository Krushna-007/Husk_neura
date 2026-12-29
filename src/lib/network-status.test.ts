// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { addLayer, createLayer, createTemplate, type Graph } from "./graph-edit";
import { analyseNetwork } from "./network-status";
import { templates } from "./templates";

const build = (...types: string[]) => types.reduce(addLayer, { nodes: [], edges: [] } as Graph);
const statusOf = ({ nodes, edges }: Graph) => analyseNetwork(nodes, edges).status;

describe("analyseNetwork", () => {
  it("asks for an Input, then an Output, then says it is ready", () => {
    expect(statusOf(build()).phase).toBe("empty");
    expect(statusOf(build("Dense")).suggest).toBe("Input");
    expect(statusOf(build("Input", "Flatten")).suggest).toBe("Output");
    expect(statusOf(build("Input", "Flatten", "Output")).phase).toBe("ready");
  });

  it("points at a layer nothing feeds, without calling it an error", () => {
    const graph = build("Input", "Flatten", "Output");
    const stray = createLayer("Dense", { x: 0, y: 0 });
    const network = analyseNetwork([...graph.nodes, stray], graph.edges);
    expect(network.status).toMatchObject({ phase: "building", nodeId: stray.id });
    expect(network.loose.has(stray.id)).toBe(true);
  });

  it("explains a shape that does not fit", () => {
    const status = statusOf(build("Input", "Flatten", "Conv2D"));
    expect(status.phase).toBe("error");
    expect(status.detail).not.toBe("");
  });

  it("reports a loop", () => {
    const graph = build("Input", "Flatten");
    const [a, b] = graph.nodes;
    const edges = [...graph.edges, { id: "back", source: b.id, target: a.id }];
    expect(analyseNetwork(graph.nodes, edges).status.phase).toBe("error");
  });

  it.each(templates.map(({ id }) => id))("finds %s ready", (id) => {
    expect(statusOf(createTemplate(id, { x: 0, y: 0 })!).phase).toBe("ready");
  });
});
