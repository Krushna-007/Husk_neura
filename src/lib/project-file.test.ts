// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { createTemplate } from "./graph-edit";
import { packProject, parseProject, serializeProject, unpackProject } from "./project-file";
import { DEFAULT_TRAINING } from "./training";

const training = { ...DEFAULT_TRAINING, optimizer: "sgd" as const, epochs: 25 };
const project = { ...createTemplate("simple-classifier", { x: 0, y: 0 })!, training };

describe("project files", () => {
  it("reads back what it wrote", () => {
    const { nodes, edges, training: saved } = parseProject(serializeProject(project));
    expect(saved).toEqual(training);
    expect(nodes).toEqual(project.nodes);
    expect(edges).toEqual(project.edges);
  });

  it.each([
    ["not json", /not valid JSON/],
    ["null", /no layers/],
    ['{"nodes":{},"edges":[]}', /no layers/],
    ['{"nodes":[{"id":"a","position":{"x":0,"y":0},"data":{"type":"Nope"}}],"edges":[]}', /Nope/],
  ])("explains why %s cannot be opened", (text, message) => {
    expect(() => parseProject(text)).toThrow(message);
  });

  it("drops connections to layers that are not in the file", () => {
    const edges = [...project.edges, { id: "x", source: "gone", target: project.nodes[0].id }];
    expect(parseProject(JSON.stringify({ ...project, edges })).edges).toHaveLength(
      project.edges.length
    );
  });

  it("opens files from before training was saved, and mends settings out of range", () => {
    const { nodes, edges } = project;
    expect(parseProject(JSON.stringify({ nodes, edges })).training).toEqual(DEFAULT_TRAINING);
    const odd = { epochs: -4, learningRate: "fast", optimizer: "magic", batchSize: 64 };
    expect(parseProject(JSON.stringify({ nodes, edges, training: odd })).training).toEqual({
      ...DEFAULT_TRAINING,
      epochs: 1,
      batchSize: 64,
    });
  });
});

describe("links", () => {
  it("carries the whole network", async () => {
    const [first, ...rest] = project.nodes;
    const nodes = [first, { ...rest[0], data: { ...rest[0].data, name: "encoder", off: true } }, ...rest.slice(1)];
    const text = await packProject({ ...project, nodes });
    expect(text).toMatch(/^[\w-]+$/);
    const opened = await unpackProject(text);
    expect(opened.nodes.map(({ data }) => data)).toEqual(
      JSON.parse(JSON.stringify(nodes.map(({ data }) => data)))
    );
    expect(opened.edges).toHaveLength(project.edges.length);
    expect(opened.training).toEqual(training);
  });

  it("explains a link that was cut short", async () => {
    const text = await packProject(project);
    await expect(unpackProject(text.slice(0, 40))).rejects.toThrow(/cut short/);
  });
});
