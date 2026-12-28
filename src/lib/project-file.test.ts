import { describe, expect, it } from "vitest";

import { createTemplate } from "./graph-edit";
import { parseProject, serializeProject } from "./project-file";

const project = createTemplate("simple-classifier", { x: 0, y: 0 })!;

describe("project files", () => {
  it("reads back what it wrote", () => {
    const { nodes, edges } = parseProject(serializeProject(project));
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
});
