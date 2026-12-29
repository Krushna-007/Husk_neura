// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * The trained digit network, run in the browser one layer at a time.
 * Trained by scripts/train-digits.py. Channels come last, like in Keras.
 */
import samplesFile from "./samples.json";
import weightsFile from "./weights.json";

export interface Tensor {
  shape: number[];
  data: Float32Array;
}

interface Packed {
  shape: number[];
  scale: number;
  data: string;
}

const toBytes = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

/** Weights are kept as whole numbers from -127 to 127, with one scale for each layer. */
function unpack({ shape, scale, data }: Packed): Tensor {
  const whole = new Int8Array(toBytes(data).buffer);
  return { shape, data: Float32Array.from(whole, (value) => value * scale) };
}

type LayerName = "conv1" | "conv2" | "dense1" | "dense2";
const packed = weightsFile.layers as Record<LayerName, { kernel: Packed; bias: Packed }>;
const load = (name: LayerName) => ({ kernel: unpack(packed[name].kernel), bias: unpack(packed[name].bias) });

export const WEIGHTS = {
  conv1: load("conv1"),
  conv2: load("conv2"),
  dense1: load("dense1"),
  dense2: load("dense2"),
};

/** Share of the 10,000 test digits it reads correctly. */
export const TEST_ACCURACY = weightsFile.testAccuracy;

export interface Sample {
  label: number;
  guess: number;
  kind: "clear" | "wrong";
  confidence: number;
  pixels: Float32Array;
}

export const SAMPLES: Sample[] = samplesFile.map((sample) => ({
  ...sample,
  kind: sample.kind as Sample["kind"],
  pixels: Float32Array.from(toBytes(sample.pixels), (value) => value / 255),
}));

export const MISTAKES = SAMPLES.filter(({ kind }) => kind === "wrong");
/** One clearly written example of each digit. */
export const EXAMPLES = Array.from({ length: 10 }, (_, digit) =>
  SAMPLES.find(({ kind, label }) => kind === "clear" && label === digit)!
);

/* ------------------------------------------------------------------ layers */

type Weights = (typeof WEIGHTS)[LayerName];

/** Slide every filter over the picture. The edge is padded with zeros, so the size stays. */
function convolve({ shape: [height, width, channels], data }: Tensor, { kernel, bias }: Weights): Tensor {
  const [size, , , filters] = kernel.shape;
  const reach = (size - 1) / 2;
  const out = new Float32Array(height * width * filters);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * filters;
      for (let f = 0; f < filters; f++) out[at + f] = bias.data[f];
      for (let ky = 0; ky < size; ky++) {
        const row = y + ky - reach;
        if (row < 0 || row >= height) continue;
        for (let kx = 0; kx < size; kx++) {
          const column = x + kx - reach;
          if (column < 0 || column >= width) continue;
          for (let c = 0; c < channels; c++) {
            const value = data[(row * width + column) * channels + c];
            if (value === 0) continue;
            const weight = ((ky * size + kx) * channels + c) * filters;
            for (let f = 0; f < filters; f++) out[at + f] += value * kernel.data[weight + f];
          }
        }
      }
    }
  }
  return { shape: [height, width, filters], data: out };
}

const relu = ({ shape, data }: Tensor): Tensor => ({ shape, data: data.map((value) => Math.max(0, value)) });

/** Keep the largest of every 2 by 2 block. */
function pool({ shape: [height, width, channels], data }: Tensor): Tensor {
  const shape = [height / 2, width / 2, channels];
  const out = new Float32Array(shape[0] * shape[1] * channels).fill(-Infinity);
  for (let i = 0; i < data.length; i++) {
    const pixel = Math.floor(i / channels);
    const y = Math.floor(pixel / width) >> 1;
    const x = (pixel % width) >> 1;
    const to = (y * shape[1] + x) * channels + (i % channels);
    out[to] = Math.max(out[to], data[i]);
  }
  return { shape, data: out };
}

function connect({ data }: Tensor, { kernel, bias }: Weights): Tensor {
  const units = kernel.shape[1];
  const out = Float32Array.from(bias.data);
  data.forEach((value, i) => {
    if (value === 0) return;
    for (let u = 0; u < units; u++) out[u] += value * kernel.data[i * units + u];
  });
  return { shape: [units], data: out };
}

/** Turn scores into shares that add up to 1. */
export function softmax({ shape, data }: Tensor): Tensor {
  const top = Math.max(...data);
  const powers = data.map((score) => Math.exp(score - top));
  const total = powers.reduce((sum, power) => sum + power, 0);
  return { shape, data: powers.map((power) => power / total) };
}

/** What every layer gives for one picture. */
export interface Reading {
  input: Tensor;
  /** The first convolution before ReLU, so it has negative values too. */
  conv1: Tensor;
  relu1: Tensor;
  pool1: Tensor;
  conv2: Tensor;
  pool2: Tensor;
  flat: Tensor;
  dense1: Tensor;
  /** Before softmax. */
  scores: Tensor;
  output: Tensor;
  guess: number;
  confidence: number;
}

/** Read a 28 by 28 picture with values from 0 to 1. */
export function read(pixels: Float32Array): Reading {
  const input = { shape: [28, 28, 1], data: pixels };
  const conv1 = convolve(input, WEIGHTS.conv1);
  const relu1 = relu(conv1);
  const pool1 = pool(relu1);
  const conv2 = relu(convolve(pool1, WEIGHTS.conv2));
  const pool2 = pool(conv2);
  const flat = { shape: [784], data: pool2.data };
  const dense1 = relu(connect(flat, WEIGHTS.dense1));
  const scores = connect(dense1, WEIGHTS.dense2);
  const output = softmax(scores);
  const guess = strongest(output.data);
  return { input, conv1, relu1, pool1, conv2, pool2, flat, dense1, scores, output, guess, confidence: output.data[guess] };
}

export const strongest = (values: ArrayLike<number>) =>
  Array.from(values).reduce((best, value, i, all) => (value > all[best] ? i : best), 0);

/** Never "100.0%" or "0.0%": softmax reaches neither. */
export function percent(share: number): string {
  if (share >= 0.9995) return "over 99.9%";
  return share < 0.0005 ? "under 0.1%" : `${(share * 100).toFixed(1)}%`;
}

/* ----------------------------------------------------------------- drawing */

/**
 * Fit a drawing the way MNIST digits were fitted: scaled until the longer side
 * is 20 pixels, then placed with its centre of mass in the middle of 28 by 28.
 */
export function fitDigit(ink: ArrayLike<number>, size: number): Float32Array {
  let [left, top, right, bottom] = [size, size, -1, -1];
  for (let i = 0; i < size * size; i++) {
    if (ink[i] < 0.05) continue;
    const x = i % size;
    const y = Math.floor(i / size);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const out = new Float32Array(28 * 28);
  if (right < 0) return out;

  const step = Math.max(right - left + 1, bottom - top + 1) / 20;
  const width = Math.max(1, Math.round((right - left + 1) / step));
  const height = Math.max(1, Math.round((bottom - top + 1) / step));
  const small = new Float32Array(width * height);
  let [sum, sumX, sumY] = [0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = averageOver(ink, size, left + x * step, top + y * step, step);
      small[y * width + x] = value;
      sum += value;
      sumX += value * (x + 0.5);
      sumY += value * (y + 0.5);
    }
  }
  const shiftX = Math.min(28 - width, Math.max(0, Math.round(14 - sumX / sum)));
  const shiftY = Math.min(28 - height, Math.max(0, Math.round(14 - sumY / sum)));
  small.forEach((value, i) => {
    out[(Math.floor(i / width) + shiftY) * 28 + (i % width) + shiftX] = value;
  });
  return out;
}

/** The mean of a square of the drawing. Parts of a pixel count in part. */
function averageOver(ink: ArrayLike<number>, size: number, x: number, y: number, side: number): number {
  let total = 0;
  for (let row = Math.floor(y); row < Math.min(size, y + side); row++) {
    const tall = Math.min(row + 1, y + side) - Math.max(row, y);
    for (let column = Math.floor(x); column < Math.min(size, x + side); column++) {
      const wide = Math.min(column + 1, x + side) - Math.max(column, x);
      total += ink[row * size + column] * tall * wide;
    }
  }
  return total / (side * side);
}
