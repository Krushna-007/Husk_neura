// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";
import { generatePyTorchCode } from "./code-generation-pytorch";
import { parseGraphToDAG } from "./dag-parser";
import { getAllTemplates } from "./templates";
import { graph } from "./test-graph";

const IMAGE = { inputType: "image_grayscale", height: 28, width: 28 };
const template = (id: string) => {
  const { nodes, edges } = getAllTemplates().find((t) => t.id === id)!.network;
  return generatePyTorchCode(parseGraphToDAG(nodes, edges));
};
const pytorch = (...args: Parameters<typeof graph>) => generatePyTorchCode(graph(...args));

describe("PyTorch code generation", () => {
  it("flattens before the first Linear layer in LeNet", () => {
    const code = template("image-classifier-lenet");
    expect(code).toContain("nn.Flatten(),\n    nn.Linear(3136, 120");
  });

  it("keeps only the last LSTM timestep when sequences are not returned", () => {
    const code = template("text-classifier-lstm");
    expect(code).toContain("x, _ = self.lstm(x)");
    expect(code).toContain("x = x[:, -1, :]");
  });

  it("feeds an Add layer from the branches wired to it", () => {
    const code = template("tabular-mlp");
    expect(code).toContain("torch.stack([x_activation, x_batchnormalization_1], dim=0).sum(dim=0)");
    expect(code).not.toContain("inputs");
  });

  it("applies inline activations inside a custom module", () => {
    const code = pytorch({ inputType: "sequence_indices", seqIndicesLength: 12 }, [
      ["Embedding"],
      ["LSTM"],
      ["Dense", { units: 8, activation: "relu" }],
    ]);
    expect(code).toContain("self.dense_act = nn.ReLU()");
    expect(code).toContain("x = self.dense_act(x)");
  });

  it("repeats a layer with the right input size each time", () => {
    const code = pytorch({ inputType: "flat_data", flatSize: 48 }, [
      ["Dense", { units: 20, multiplier: 3 }],
    ]);
    expect(code.match(/nn\.Linear\(48, 20/g)).toHaveLength(1);
    expect(code.match(/nn\.Linear\(20, 20/g)).toHaveLength(2);
  });

  it("matches Keras same padding for strided and even kernels", () => {
    expect(
      pytorch(IMAGE, [["Conv2D", { kernel_size: "(3,3)", strides: "(2,2)", padding: "same" }]])
    ).toContain("nn.ZeroPad2d((0, 1, 0, 1))");
    expect(
      pytorch(IMAGE, [["MaxPool2D", { pool_size: "(2,2)", strides: "(1,1)", padding: "same" }]])
    ).toContain("[:, :, 1:, 1:]");
  });

  it("says so when a layer has no PyTorch export", () => {
    const code = pytorch(IMAGE, [["ZeroPadding2D"], ["Conv2D"]]);
    expect(code).toContain("# WARNING: PyTorch export does not support ZeroPadding2D yet.");
  });
});
