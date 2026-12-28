import { describe, expect, it } from "vitest";

import { parseGraphToDAG } from "../dag-parser";
import { getLayerDefinition, layerDefinitions } from "../layer-definitions";
import { getDefaultParams } from "../layers/parameters";
import { analyseNetwork } from "../network-status";
import { templates } from "../templates";
import { computeActivations, runLayer } from "./index";
import { OPERATIONS } from "./operations";
import { createSample } from "./samples";
import { sizeOf, type Tensor } from "./tensor";

const image = (h = 12, w = 10, c = 3) => createSample({ inputType: "image_custom" }, [h, w, c], 3);
const vector = (n = 20) => createSample({ inputType: "flat_data" }, [n], 3);
const sequence = (t = 9, f = 6) => createSample({ inputType: "sequence" }, [t, f], 3);
const tensor = (shape: number[], values: number[]): Tensor => ({ shape, data: Float32Array.from(values) });
const run = (type: string, params: object, ...inputs: Tensor[]) =>
  runLayer(type, { ...getDefaultParams(type), ...params }, inputs, 1)!;

const INPUTS = [image(), sequence(), vector()];

describe("runLayer", () => {
  it("has an operation for every layer except Input", () => {
    const types = Object.keys(layerDefinitions).filter((type) => type !== "Input");
    expect(types.filter((type) => !OPERATIONS[type])).toEqual([]);
  });

  // Every select option of every layer, on every input it accepts.
  const cases = Object.entries(layerDefinitions).flatMap(([type, { parameters }]) =>
    type === "Input"
      ? []
      : [
          {},
          ...parameters.flatMap(({ key, options = [] }) => options.map(({ value }) => ({ [key]: value }))),
          ...(layerDefinitions[type].supportsMultiplier ? [{ multiplier: 2 }] : []),
        ].map((params) => ({ type, params, name: `${type} ${JSON.stringify(params)}` }))
  );
  it.each(cases)("$name gives the shape its definition reports", ({ type, params }) => {
    const definition = getLayerDefinition(type)!;
    const all: Record<string, unknown> = { ...getDefaultParams(type), ...params };
    let ran = 0;
    for (const input of INPUTS) {
      const inputs = type === "Merge" ? [input, input] : [input];
      const shapes = inputs.map(({ shape }) => shape);
      if (!definition.validateInputs(shapes, all).isValid) continue;
      const shape = definition.computeShape(shapes, all);
      if (!shape?.every(Number.isInteger)) continue;
      const result = runLayer(type, all, inputs, 1)!;
      expect(result.data).toHaveLength(sizeOf(result.shape));
      expect(result.data.every(Number.isFinite)).toBe(true);
      if (!("multiplier" in all) || all.multiplier === 1) expect(result.shape).toEqual(shape);
      ran++;
    }
    if (type !== "Permute" && type !== "ReshapeFlat" && all.layer_type !== "Conv2D") {
      expect(ran).toBeGreaterThan(0);
    }
  });

  it("takes the largest value in each pool", () => {
    const input = tensor([2, 4, 1], [1, 5, 2, 0, 3, 4, 8, 6]);
    expect([...run("MaxPool2D", {}, input).data]).toEqual([5, 8]);
    expect([...run("AveragePooling2D", {}, input).data]).toEqual([3.25, 4]);
  });

  it("crops from the sides it is told to", () => {
    const input = tensor([3, 3, 1], [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...run("Cropping2D", { cropping: "((1,0),(0,1))" }, input).data]).toEqual([4, 5, 7, 8]);
  });

  it("swaps axes", () => {
    const input = tensor([2, 3], [1, 2, 3, 4, 5, 6]);
    expect([...run("Permute", { dims: "(2, 1)" }, input).data]).toEqual([1, 4, 2, 5, 3, 6]);
  });

  it("joins channels, not rows", () => {
    const [a, b] = [tensor([2, 1], [1, 2]), tensor([2, 1], [8, 9])];
    expect([...run("Merge", { mode: "concat" }, a, b).data]).toEqual([1, 8, 2, 9]);
    expect([...run("Merge", { mode: "average" }, a, b).data]).toEqual([4.5, 5.5]);
  });

  it("drops about the share it is told to and scales the rest", () => {
    const ones = tensor([1000], Array(1000).fill(1));
    const { data } = run("Dropout", { rate: 0.25 }, ones);
    const dropped = data.filter((value) => value === 0).length;
    expect(dropped).toBeGreaterThan(200);
    expect(dropped).toBeLessThan(300);
    expect(Math.max(...data)).toBeCloseTo(4 / 3);
  });

  it("ends in probabilities that add up to one", () => {
    const { data } = run("Output", {}, vector());
    expect(data.reduce((a, b) => a + b)).toBeCloseTo(1);
  });

  it("keeps the first filters when more are added", () => {
    const few = run("Conv2D", { filters: 2 }, image());
    const more = run("Conv2D", { filters: 5 }, image());
    expect(more.data[0]).toBe(few.data[0]);
    expect(more.data[6]).toBe(few.data[3]);
  });
});

describe("computeActivations", () => {
  it.each(templates.map(({ id, network }) => ({ id, network })))(
    "runs the whole $id template quickly",
    ({ network: { nodes, edges } }) => {
      const dag = parseGraphToDAG(nodes, edges);
      const { shapes } = analyseNetwork(nodes, edges);
      const start = performance.now();
      const results = computeActivations(dag, shapes, 3);
      expect(performance.now() - start).toBeLessThan(400);
      expect(results.size).toBe(nodes.length);
      results.forEach(({ shape }, id) => expect(shape).toEqual(shapes.get(id)));
    }
  );

  it("reuses what an edit did not touch", () => {
    const { nodes, edges } = templates[0].network;
    const dag = parseGraphToDAG(nodes, edges);
    const { shapes } = analyseNetwork(nodes, edges);
    const cache = new Map();
    const first = computeActivations(dag, shapes, 3, cache);
    const again = computeActivations(dag, shapes, 3, cache);
    const other = computeActivations(dag, shapes, 4, cache);
    const id = dag.orderedNodes[1].id;
    expect(again.get(id)).toBe(first.get(id));
    expect(other.get(id)).not.toBe(first.get(id));
  });
});
