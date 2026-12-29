// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Small helpers shared by the PyTorch generators.
 *
 * Shapes on the canvas are Keras-style (channels last, no batch dimension).
 * PyTorch wants images channels first, so conversion happens here only.
 */

/** (H, W, C) -> (C, H, W); every other rank keeps its order. */
export function toPyTorchDims(shape: number[]): number[] {
  return shape.length === 3 ? [shape[2], shape[0], shape[1]] : shape;
}

/** Input dimensions the generator attached to a layer, without the batch. */
export function inputDimsOf(params: Record<string, unknown>): number[] {
  return Array.isArray(params._inputDims) ? (params._inputDims as number[]) : [];
}

/** Size of the feature axis: channels for images, the last axis otherwise. */
export function featuresOf(dims: number[]): number | undefined {
  return dims.length === 3 ? dims[0] : dims[dims.length - 1];
}

/** "(3,3)", "3" or 3 -> [3, 3] */
export function parsePair(value: unknown, fallback: number): [number, number] {
  const parts = String(value ?? "")
    .replace(/[()[\]\s]/g, "")
    .split(",")
    .map((s) => parseInt(s, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  const first = parts[0] ?? fallback;
  return [first, parts[1] ?? first];
}

/** Python literal: a plain int when both sides match, else a tuple. */
export function formatPair([a, b]: [number, number]): string {
  return a === b ? String(a) : `(${a}, ${b})`;
}

/** Keras/TensorFlow "same" padding for one axis, as [before, after]. */
export function samePadding(
  size: number,
  kernel: number,
  stride: number
): [number, number] {
  const total = Math.max((Math.ceil(size / stride) - 1) * stride + kernel - size, 0);
  const before = Math.floor(total / 2);
  return [before, total - before];
}

/** nn pooling code that reproduces the Keras output size and values. */
export function poolingCode(
  type: "MaxPool2d" | "AvgPool2d",
  params: Record<string, unknown>
): { init: string; forward: string; imports: string[]; moduleOnly: boolean } {
  const kernel = parsePair(params.pool_size, 2);
  const stride = params.strides ? parsePair(params.strides, kernel[0]) : kernel;
  const padding: [number, number] = [0, 0];
  const trim = [":", ":"];
  let ceilMode = false;

  const dims = inputDimsOf(params);
  if (String(params.padding) === "same" && dims.length === 3) {
    for (const axis of [0, 1]) {
      const [before, after] = samePadding(dims[axis + 1], kernel[axis], stride[axis]);
      padding[axis] = before;
      if (after > before) {
        // Keras puts the odd leftover pixel at the end. ceil_mode does the
        // same, except at stride 1, where the extra first window is cut off.
        if (stride[axis] > 1) {
          ceilMode = true;
        } else {
          padding[axis] = after;
          trim[axis] = "1:";
        }
      }
    }
  }

  const padded = padding[0] > 0 || padding[1] > 0;
  const trimmed = trim.includes("1:");
  const args = [
    `kernel_size=${formatPair(kernel)}`,
    `stride=${formatPair(stride)}`,
    ...(padded ? [`padding=${formatPair(padding)}`] : []),
    ...(ceilMode ? ["ceil_mode=True"] : []),
    ...(padded && type === "AvgPool2d" ? ["count_include_pad=False"] : []),
  ];
  return {
    init: `self.layer = nn.${type}(${args.join(", ")})`,
    forward: `x = self.layer(x)${trimmed ? `[:, :, ${trim.join(", ")}]` : ""}`,
    imports: ["torch.nn"],
    moduleOnly: trimmed,
  };
}

/** nn constructor for an activation, or null when it is the identity. */
export function activationModule(name: unknown, dims: number[]): string | null {
  switch (String(name ?? "linear")) {
    case "relu":
      return "nn.ReLU()";
    case "sigmoid":
      return "nn.Sigmoid()";
    case "tanh":
      return "nn.Tanh()";
    case "softmax":
      return `nn.Softmax(dim=${dims.length === 3 ? 1 : -1})`;
    case "leaky_relu":
      return "nn.LeakyReLU(0.2)";
    case "elu":
      return "nn.ELU()";
    default:
      return null;
  }
}
