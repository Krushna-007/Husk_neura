// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { generateCode } from "./code-generation";
import { activeGraph, parseGraphToDAG, toPythonName, type DAGResult } from "./dag-parser";
import { addLayer, createTemplate, patchLayer, type Graph } from "./graph-edit";
import { graph } from "./test-graph";
import { DEFAULT_TRAINING, type Training } from "./training";

const FLAT = { inputType: "flat_data", flatSize: 48 };
const dag = graph(FLAT, [["Dense", { units: 8 }], ["Output"]]);
const using = (change: Partial<Training>): Training => ({ ...DEFAULT_TRAINING, ...change });
const both = async (network: DAGResult, change: Partial<Training> = {}) => ({
  keras: await generateCode(network, "keras", using(change)),
  torch: await generateCode(network, "pytorch", using(change)),
});

describe("training settings", () => {
  it("write the optimizer with its own settings", async () => {
    const { keras, torch } = await both(dag, { optimizer: "sgd", learningRate: 0.01, momentum: 0.8, weightDecay: 0.0001 });
    expect(keras).toContain("SGD(learning_rate=0.01, momentum=0.8, weight_decay=0.0001)");
    expect(torch).toContain("SGD(model.parameters(), lr=0.01, momentum=0.8, weight_decay=0.0001)");
  });

  it("keep momentum to the optimizer that has it", async () => {
    const { keras, torch } = await both(dag, { optimizer: "adam" });
    expect(keras).toContain("Adam(learning_rate=0.001)");
    expect(keras + torch).not.toContain("momentum");
  });

  it("write epochs, batch size and the share kept aside", async () => {
    const { keras, torch } = await both(dag, { epochs: 7, batchSize: 64, validation: 0.25 });
    expect(keras).toContain("epochs=7,\n        batch_size=64,\n        validation_split=0.25,");
    expect(torch).toContain("for epoch in range(7):");
    expect(torch).toContain("batch_size=64, shuffle=True");
    expect(torch).toContain("len(data) * 0.25");
  });

  it("stop early only when there is data to check on", async () => {
    expect((await both(dag, { patience: 3 })).keras).toContain("EarlyStopping(\n        patience=3");
    const without = await both(dag, { patience: 3, validation: 0 });
    expect(without.keras + without.torch).not.toMatch(/EarlyStopping|waited/);
  });

  it("does not squash twice when the network already ends in softmax", async () => {
    const ending = graph(FLAT, [["Dense", { units: 10, activation: "softmax" }]]);
    expect((await both(ending)).torch).toContain("torch.log(out + 1e-9)");
    expect((await both(dag)).torch).toContain("loss_fn = nn.CrossEntropyLoss()");
  });
});

const build = (...types: string[]) => types.reduce(addLayer, { nodes: [], edges: [] } as Graph);

describe("layer names", () => {
  it.each([
    ["Edge finder 2", "edge_finder_2"],
    ["  Été ", "ete"],
    ["2nd block", "layer_2nd_block"],
    ["class", "class_layer"],
    ["train", "train_layer"],
    ["🙂", ""],
  ])("turns %j into %j", (name, expected) => {
    expect(toPythonName(name)).toBe(expected);
  });

  it("reach the code, and stay apart when two are the same", async () => {
    let network = build("Input", "Flatten", "Dense", "Dense", "Output");
    for (const { id, data } of network.nodes) {
      if (data.type === "Dense") network = patchLayer(network, id, { name: "Hidden" });
    }
    const { keras, torch } = await both(parseGraphToDAG(network.nodes, network.edges));
    expect(keras).toContain("name='hidden')");
    expect(keras).toContain("name='hidden_1')");
    expect(torch).toContain("self.hidden = nn.Linear(784, 128");
    expect(torch).toContain("self.hidden_1 = nn.Linear(128, 128");
  });
});

describe("layers that are turned off", () => {
  const off = (network: Graph, type: string) =>
    patchLayer(network, network.nodes.find(({ data }) => data.type === type)!.id, { off: true });

  it("let data pass by", async () => {
    const network = off(build("Input", "Flatten", "Dropout", "Output"), "Dropout");
    const { nodes, edges } = activeGraph(network.nodes, network.edges);
    expect(nodes.map(({ data }) => data.type)).toEqual(["Input", "Flatten", "Output"]);
    expect(edges).toHaveLength(2);
    const { keras } = await both(parseGraphToDAG(network.nodes, network.edges));
    expect(keras).not.toContain("Dropout");
  });

  it("can be several in a row", () => {
    const network = off(off(build("Input", "Flatten", "Dense", "Dropout", "Output"), "Dense"), "Dropout");
    const { edges } = activeGraph(network.nodes, network.edges);
    expect(edges).toHaveLength(2);
  });

  it("join both sides of a branch", () => {
    const network = off(createTemplate("tabular-mlp", { x: 0, y: 0 })!, "BatchNormalization");
    expect(parseGraphToDAG(network.nodes, network.edges).isValid).toBe(true);
  });
});
