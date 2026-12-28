/** What every layer of a network outputs for one sample. */
import type { DAGResult } from "../dag-parser";
import { getLayerDefinition, getRepeatCount } from "../layer-definitions";
import { OPERATIONS } from "./operations";
import { createSample } from "./samples";
import { sizeOf, type Tensor } from "./tensor";

export type { Tensor } from "./tensor";
export { showsDigit } from "./samples";

export type Activations = Map<string, Tensor>;

/** Above this a layer is too large to compute while someone is editing. */
const MAX_VALUES = 1_500_000;

/** Results of the last run, so an edit only recomputes what comes after it. */
export type ActivationCache = Map<string, Tensor>;

/** The output of one layer, or null when it cannot be computed here. */
export function runLayer(
  type: string,
  params: Record<string, unknown>,
  inputs: Tensor[],
  seed: number
): Tensor | null {
  const definition = getLayerDefinition(type);
  const operation = OPERATIONS[type];
  if (!definition || !operation) return null;

  let current = inputs;
  for (let pass = 0; pass < getRepeatCount(type, params); pass++) {
    const shape = definition.computeShape(current.map((input) => input.shape), params);
    if (!shape || !shape.every((n) => Number.isInteger(n) && n > 0)) return null;
    if (sizeOf(shape) > MAX_VALUES) return null;
    current = [operation({ params, inputs: current, shape, seed: seed + pass * 101 })];
  }
  return current[0];
}

/**
 * Run the network once. A layer that does not fit, or is too large, has no
 * result, and neither does anything after it.
 */
export function computeActivations(
  { orderedNodes, edgeMap }: Pick<DAGResult, "orderedNodes" | "edgeMap">,
  shapes: Map<string, number[]>,
  digit: number,
  cache: ActivationCache = new Map()
): Activations {
  const sources = new Map<string, string[]>();
  edgeMap.forEach((targets, source) =>
    targets.forEach((target) => sources.set(target, [...(sources.get(target) ?? []), source]))
  );

  const results: Activations = new Map();
  const keys = new Map<string, string>();
  const used: ActivationCache = new Map();

  orderedNodes.forEach(({ id, type, params }, seed) => {
    const shape = shapes.get(id);
    if (!shape) return;
    const from = sources.get(id) ?? [];
    const inputs = from.map((source) => results.get(source));
    if (inputs.some((input) => !input)) return;

    const key = JSON.stringify([type, seed, params, type === "Input" ? digit : from.map((s) => keys.get(s))]);
    const compute = () => {
      if (type !== "Input") return runLayer(type, params, inputs as Tensor[], seed);
      return sizeOf(shape) > MAX_VALUES ? null : createSample(params, shape, digit);
    };
    const result = cache.get(key) ?? compute();
    if (!result) return;
    keys.set(id, key);
    used.set(key, result);
    results.set(id, result);
  });

  cache.clear();
  used.forEach((tensor, key) => cache.set(key, tensor));
  return results;
}
