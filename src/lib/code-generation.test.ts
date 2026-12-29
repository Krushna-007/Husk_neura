// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";
import { generateFunctionalKerasCode, generateKerasCode } from "./code-generation";
import { graph } from "./test-graph";

const FLAT = { inputType: "flat_data", flatSize: 48 };
const keras = (layers: Parameters<typeof graph>[1]) =>
  generateKerasCode(graph(FLAT, layers).orderedNodes);

describe("Keras code generation", () => {
  it.each([
    ["multiclass", "categorical_crossentropy", "accuracy"],
    ["binary", "binary_crossentropy", "accuracy"],
    ["multilabel", "binary_crossentropy", "binary_accuracy"],
    ["regression", "mse", "mae"],
  ])("compiles a %s output with %s", (outputType, loss, metric) => {
    const code = keras([["Output", { outputType }]]);
    expect(code).toContain(`loss='${loss}'`);
    expect(code).toContain(`metrics=['${metric}']`);
  });

  it("goes by the final activation when there is no Output layer", () => {
    expect(keras([["Dense", { activation: "softmax" }]])).toContain("'categorical_crossentropy'");
    expect(keras([["Dense", { units: 1, activation: "sigmoid" }]])).toContain("'binary_crossentropy'");
    expect(keras([["Dense", { activation: "linear" }]])).toContain("loss='mse'");
  });

  it("gives each output of a multi-output model its own loss", async () => {
    const dag = graph(FLAT, [
      ["Output", { outputType: "binary" }],
      ["Output", { outputType: "regression" }],
    ]);
    dag.edgeMap.set("n0", ["n1", "n2"]);
    dag.edgeMap.set("n1", []);
    const code = await generateFunctionalKerasCode(dag);
    expect(code).toContain("loss=['binary_crossentropy', 'mse']");
    expect(code).toContain("metrics=[['accuracy'], ['mae']]");
  });

  it("writes a flat input shape as a tuple", async () => {
    const code = await generateFunctionalKerasCode(graph(FLAT, [["Output"]]));
    expect(code).toContain("Input(shape=(48,))");
  });
});
