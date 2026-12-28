/**
 * One forward pass for every layer type.
 *
 * Weights are random but seeded: this shows what a layer does to its input,
 * not what a trained network has learned. Each unit has its own seed, so
 * changing 32 filters to 64 keeps the first 32 as they were.
 */
import { parseTupleOrNumber } from "../utils";
import { createRandom, signed } from "./random";
import { createTensor, sizeOf, type Tensor } from "./tensor";

type Params = Record<string, unknown>;

export interface Pass {
  params: Params;
  inputs: Tensor[];
  /** The output shape, from the layer definition. */
  shape: number[];
  seed: number;
}

type Operation = (pass: Pass) => Tensor;

/** Inputs one unit reads. The rest have zero weight, which keeps wide layers fast. */
const MAX_FAN_IN = 512;
const MAX_CHANNELS_IN = 16;

const seedFor = (seed: number, unit: number) => seed * 7919 + unit * 31;

const pair = (value: unknown, fallback: number): [number, number] =>
  parseTupleOrNumber(String(value ?? "")) ?? [fallback, fallback];

/* ---------------------------------------------------------------- activation */

const CURVES: Record<string, (x: number) => number> = {
  relu: (x) => Math.max(0, x),
  sigmoid: (x) => 1 / (1 + Math.exp(-x)),
  tanh: Math.tanh,
  leaky_relu: (x) => (x > 0 ? x : 0.2 * x),
  elu: (x) => (x > 0 ? x : Math.exp(x) - 1),
};

/** Softmax over the last axis. */
function softmax({ shape, data }: Tensor): Tensor {
  const size = shape[shape.length - 1];
  const result = new Float32Array(data.length);
  for (let start = 0; start < data.length; start += size) {
    let peak = -Infinity;
    for (let i = 0; i < size; i++) peak = Math.max(peak, data[start + i]);
    let total = 0;
    for (let i = 0; i < size; i++) total += Math.exp(data[start + i] - peak);
    for (let i = 0; i < size; i++) result[start + i] = Math.exp(data[start + i] - peak) / total;
  }
  return { shape, data: result };
}

function activate(tensor: Tensor, name: unknown): Tensor {
  if (name === "softmax") return softmax(tensor);
  const curve = CURVES[String(name)];
  return curve ? { shape: tensor.shape, data: tensor.data.map(curve) } : tensor;
}

/* --------------------------------------------------------------------- dense */

/** Fully connected over the last axis. */
function dense(input: Tensor, units: number, seed: number): Tensor {
  const features = input.shape[input.shape.length - 1];
  const rows = input.data.length / features;
  const output = createTensor([...input.shape.slice(0, -1), units]);
  const step = Math.max(1, features / MAX_FAN_IN);
  const fanIn = Math.min(features, MAX_FAN_IN);
  const scale = 1.8 / Math.sqrt(fanIn);
  const weights = new Float32Array(fanIn);
  for (let unit = 0; unit < units; unit++) {
    const random = createRandom(seedFor(seed, unit));
    for (let i = 0; i < fanIn; i++) weights[i] = signed(random) * scale;
    const start = Math.floor(random() * step);
    for (let row = 0; row < rows; row++) {
      let sum = 0;
      for (let i = 0; i < fanIn; i++) {
        sum += weights[i] * input.data[row * features + Math.floor(i * step) + start];
      }
      output.data[row * units + unit] = sum;
    }
  }
  return output;
}

/* --------------------------------------------------------------- convolution */

/** Most first filters of a trained network find edges, so these lean that way. */
function kernelFor(random: () => number, height: number, width: number): Float32Array {
  const angle = random() * Math.PI * 2;
  const kernel = new Float32Array(height * width);
  const reach = Math.max(1, (Math.max(height, width) - 1) / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across =
        Math.cos(angle) * (x - (width - 1) / 2) + Math.sin(angle) * (y - (height - 1) / 2);
      kernel[y * width + x] =
        ((across / reach) * 0.55 + signed(random) * 0.3) / Math.sqrt(height * width);
    }
  }
  return kernel;
}

/** Padding before the input that gives the output size the definition reports. */
const padBefore = (size: number, out: number, kernel: number, stride: number) =>
  Math.max(0, Math.floor(((out - 1) * stride + kernel - size) / 2));

interface Window {
  kernel: [number, number];
  stride: [number, number];
}

/** Slide a window over an image and hand each position's in-bounds span to `read`. */
function slide(
  [height, width]: number[],
  [outHeight, outWidth]: number[],
  { kernel, stride }: Window,
  read: (index: number, top: number, left: number) => void
) {
  const padTop = padBefore(height, outHeight, kernel[0], stride[0]);
  const padLeft = padBefore(width, outWidth, kernel[1], stride[1]);
  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      read(y * outWidth + x, y * stride[0] - padTop, x * stride[1] - padLeft);
    }
  }
}

function convolve(input: Tensor, shape: number[], window: Window, seed: number): Tensor {
  const [height, width, channels] = input.shape;
  const [outHeight, outWidth, filters] = shape;
  const [kernelHeight, kernelWidth] = window.kernel;
  const output = createTensor(shape);
  const fanIn = Math.min(channels, MAX_CHANNELS_IN);
  for (let filter = 0; filter < filters; filter++) {
    const random = createRandom(seedFor(seed, filter));
    const offset = Math.floor(random() * channels);
    for (let i = 0; i < fanIn; i++) {
      const channel = (offset + Math.floor((i * channels) / fanIn)) % channels;
      const weights = kernelFor(random, kernelHeight, kernelWidth);
      const gain = 2 / Math.sqrt(fanIn);
      slide([height, width], [outHeight, outWidth], window, (index, top, left) => {
        let sum = 0;
        for (let y = Math.max(0, -top); y < kernelHeight && top + y < height; y++) {
          for (let x = Math.max(0, -left); x < kernelWidth && left + x < width; x++) {
            sum +=
              weights[y * kernelWidth + x] *
              input.data[((top + y) * width + left + x) * channels + channel];
          }
        }
        output.data[index * filters + filter] += sum * gain;
      });
    }
  }
  return output;
}

const conv2D: Operation = ({ params, inputs, shape, seed }) =>
  activate(
    convolve(
      inputs[0],
      shape,
      { kernel: pair(params.kernel_size, 3), stride: pair(params.strides, 1) },
      seed
    ),
    params.activation
  );

/** One dimension is an image one pixel high. */
function convolve1D(input: Tensor, shape: number[], size: number, stride: number, seed: number) {
  const image = { shape: [1, ...input.shape], data: input.data };
  const window: Window = { kernel: [1, size], stride: [1, stride] };
  return { shape, data: convolve(image, [1, ...shape], window, seed).data };
}

const conv1D: Operation = ({ params, inputs, shape, seed }) =>
  activate(
    convolve1D(
      inputs[0],
      shape,
      Number(params.kernel_size) || 3,
      Number(params.strides) || 1,
      seed
    ),
    params.activation
  );

/** Spread the pixels apart, then convolve: what a transposed convolution does. */
const conv2DTranspose: Operation = ({ params, inputs, shape, seed }) => {
  const [input] = inputs;
  const [height, width, channels] = input.shape;
  const stride = pair(params.strides, 2);
  const spread = createTensor([shape[0], shape[1], channels]);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const top = y * stride[0];
      const left = x * stride[1];
      if (top >= shape[0] || left >= shape[1]) continue;
      for (let c = 0; c < channels; c++) {
        spread.data[(top * shape[1] + left) * channels + c] =
          input.data[(y * width + x) * channels + c];
      }
    }
  }
  const window: Window = { kernel: pair(params.kernel_size, 3), stride: [1, 1] };
  return activate(convolve(spread, shape, window, seed), params.activation);
};

/* ------------------------------------------------------------------- pooling */

const pool =
  (kind: "max" | "average"): Operation =>
  ({ params, inputs, shape }) => {
    const [{ data, shape: from }] = inputs;
    const [height, width, channels] = from;
    const kernel = pair(params.pool_size, 2);
    const stride = params.strides ? pair(params.strides, kernel[0]) : kernel;
    const output = createTensor(shape);
    slide(from, shape, { kernel, stride }, (index, top, left) => {
      for (let c = 0; c < channels; c++) {
        let peak = -Infinity;
        let sum = 0;
        let count = 0;
        for (let y = Math.max(0, top); y < Math.min(height, top + kernel[0]); y++) {
          for (let x = Math.max(0, left); x < Math.min(width, left + kernel[1]); x++) {
            const value = data[(y * width + x) * channels + c];
            peak = Math.max(peak, value);
            sum += value;
            count++;
          }
        }
        if (count > 0) output.data[index * channels + c] = kind === "max" ? peak : sum / count;
      }
    });
    return output;
  };

const globalAverage: Operation = ({ inputs, shape }) => {
  const [{ data }] = inputs;
  const channels = shape[0];
  const output = createTensor(shape);
  data.forEach((value, i) => (output.data[i % channels] += value));
  const pixels = data.length / channels;
  return { shape, data: output.data.map((sum) => sum / pixels) };
};

/* --------------------------------------------------------- shape and padding */

const reshape: Operation = ({ inputs, shape }) => ({ shape, data: inputs[0].data });

/** Copy an image into a larger or smaller frame, moved down and right. */
function reframe(input: Tensor, shape: number[], top: number, left: number): Tensor {
  const [height, width, channels] = input.shape;
  const output = createTensor(shape);
  for (let y = 0; y < shape[0]; y++) {
    for (let x = 0; x < shape[1]; x++) {
      const fromY = y - top;
      const fromX = x - left;
      if (fromY < 0 || fromX < 0 || fromY >= height || fromX >= width) continue;
      for (let c = 0; c < channels; c++) {
        output.data[(y * shape[1] + x) * channels + c] =
          input.data[(fromY * width + fromX) * channels + c];
      }
    }
  }
  return output;
}

const zeroPadding: Operation = ({ inputs, shape }) =>
  reframe(
    inputs[0],
    shape,
    Math.floor((shape[0] - inputs[0].shape[0]) / 2),
    Math.floor((shape[1] - inputs[0].shape[1]) / 2)
  );

/** "((1,2),(3,4))", "(1,3)" or "1": the rows and columns cut from the start. */
const cropping: Operation = ({ params, inputs, shape }) => {
  const numbers = (String(params.cropping ?? "").match(/\d+/g) ?? ["1"]).map(Number);
  const top = numbers[0];
  const left = numbers.length === 4 ? numbers[2] : numbers[1] ?? top;
  return reframe(inputs[0], shape, -top, -left);
};

const permute: Operation = ({ params, inputs, shape }) => {
  const [{ data, shape: from }] = inputs;
  const order = (String(params.dims ?? "").match(/\d+/g) ?? []).map((n) => Number(n) - 1);
  const strideOf = (dims: number[]) => dims.map((_, i) => sizeOf(dims.slice(i + 1)));
  const fromStride = strideOf(from);
  const toStride = strideOf(shape);
  const output = createTensor(shape);
  for (let i = 0; i < output.data.length; i++) {
    let index = 0;
    for (let axis = 0; axis < shape.length; axis++) {
      index += (Math.floor(i / toStride[axis]) % shape[axis]) * fromStride[order[axis]];
    }
    output.data[i] = data[index];
  }
  return output;
};

/* --------------------------------------------------------------------- merge */

function concatenate(inputs: Tensor[], shape: number[], axis: number): Tensor {
  const output = createTensor(shape);
  const outer = sizeOf(shape.slice(0, axis));
  let written = 0;
  for (let row = 0; row < outer; row++) {
    for (const { data } of inputs) {
      const length = data.length / outer;
      output.data.set(data.subarray(row * length, (row + 1) * length), written);
      written += length;
    }
  }
  return output;
}

function dot([a, b]: Tensor[], shape: number[]): Tensor {
  const features = a.shape[a.shape.length - 1];
  const rows = b.data.length / features;
  const output = createTensor(shape);
  for (let i = 0; i < output.data.length; i++) {
    const row = Math.floor(i / rows);
    for (let f = 0; f < features; f++) {
      output.data[i] += a.data[row * features + f] * b.data[(i % rows) * features + f];
    }
  }
  return output;
}

const COMBINE: Record<string, (total: number, value: number) => number> = {
  add: (total, value) => total + value,
  average: (total, value) => total + value,
  multiply: (total, value) => total * value,
  subtract: (total, value) => total - value,
  maximum: Math.max,
  minimum: Math.min,
};

const merge: Operation = ({ params, inputs, shape }) => {
  const mode = String(params.mode ?? "concat");
  if (mode === "dot") return dot(inputs, shape);
  const combine = COMBINE[mode];
  if (!combine) {
    const axis = Number(params.axis) || -1;
    // Positive Keras axes count the batch dimension.
    return concatenate(inputs, shape, axis < 0 ? shape.length + axis : axis - 1);
  }
  const data = inputs[0].data.slice();
  for (const input of inputs.slice(1)) {
    for (let i = 0; i < data.length; i++) data[i] = combine(data[i], input.data[i]);
  }
  return { shape, data: mode === "average" ? data.map((sum) => sum / inputs.length) : data };
};

/* ------------------------------------------------------------ regularization */

/** Shown as it acts in training: some values go dark, the rest get louder. */
function drop(input: Tensor, rate: number, seed: number, group: number): Tensor {
  const random = createRandom(seedFor(seed, 0));
  const keep = Array.from({ length: group }, () => random() >= rate);
  const gain = rate < 1 ? 1 / (1 - rate) : 0;
  return {
    shape: input.shape,
    data: input.data.map((value, i) => (keep[i % group] ? value * gain : 0)),
  };
}

// The generators read a rate of 0 as "use the default", so this does too.
const rateOf = (params: Params) => Number(params.rate) || 0.5;

/** Centre and scale each group of values: channel by channel, or all at once. */
function normalise(input: Tensor, groups: number): Tensor {
  const mean = new Float32Array(groups);
  const spread = new Float32Array(groups);
  const count = input.data.length / groups;
  input.data.forEach((value, i) => (mean[i % groups] += value / count));
  input.data.forEach((value, i) => (spread[i % groups] += (value - mean[i % groups]) ** 2 / count));
  return {
    shape: input.shape,
    data: input.data.map(
      (value, i) => (value - mean[i % groups]) / Math.sqrt(spread[i % groups] + 1e-3)
    ),
  };
}

/* ------------------------------------------------------------------ sequence */

/** Token ids become rows of a random table. */
const embedding: Operation = ({ params, inputs, shape, seed }) => {
  const [length, features] = shape;
  const vocabulary = Number(params.input_dim) || 10000;
  const output = createTensor(shape);
  for (let t = 0; t < length; t++) {
    const token = Math.abs(Math.round(inputs[0].data[t])) % vocabulary;
    const random = createRandom(seedFor(seed, token));
    for (let f = 0; f < features; f++) output.data[t * features + f] = signed(random);
  }
  return output;
};

type Cell = "LSTM" | "GRU";

/** The hidden state after every step: [steps, units]. */
function recur(input: Tensor, units: number, cell: Cell, seed: number, reverse = false): Tensor {
  const [steps, features] = input.shape;
  const joined = features + units;
  const gates = cell === "LSTM" ? 4 : 3;
  const fanIn = Math.min(joined, 64);
  const output = createTensor([steps, units]);
  const sources = new Int32Array(units * gates * fanIn);
  const weights = new Float32Array(sources.length);
  for (let unit = 0; unit < units; unit++) {
    const random = createRandom(seedFor(seed, unit));
    for (let i = 0; i < gates * fanIn; i++) {
      const at = unit * gates * fanIn + i;
      sources[at] = Math.floor(random() * joined);
      weights[at] = (signed(random) * 2.4) / Math.sqrt(fanIn);
    }
  }

  const state = new Float32Array(joined);
  const memory = new Float32Array(units);
  const hidden = new Float32Array(units);
  const gate = (unit: number, which: number) => {
    let sum = 0;
    const start = (unit * gates + which) * fanIn;
    for (let i = 0; i < fanIn; i++) sum += weights[start + i] * state[sources[start + i]];
    return sum;
  };
  const { sigmoid } = CURVES;

  for (let step = 0; step < steps; step++) {
    const t = reverse ? steps - 1 - step : step;
    state.set(input.data.subarray(t * features, (t + 1) * features));
    for (let unit = 0; unit < units; unit++) {
      if (cell === "LSTM") {
        // Keras starts the forget gate open, with a bias of one.
        const forget = sigmoid(gate(unit, 0) + 1);
        memory[unit] = memory[unit] * forget + sigmoid(gate(unit, 1)) * Math.tanh(gate(unit, 2));
        hidden[unit] = sigmoid(gate(unit, 3)) * Math.tanh(memory[unit]);
      } else {
        const update = sigmoid(gate(unit, 0));
        const candidate = Math.tanh(gate(unit, 2) * sigmoid(gate(unit, 1)));
        hidden[unit] = update * hidden[unit] + (1 - update) * candidate;
      }
    }
    state.set(hidden, features);
    output.data.set(hidden, t * units);
  }
  return output;
}

const lastStep = ({ shape: [steps, units], data }: Tensor): Tensor => ({
  shape: [units],
  data: data.slice((steps - 1) * units),
});

const returnsSequences = (params: Params) => String(params.return_sequences) === "true";

const recurrent =
  (cell: Cell): Operation =>
  ({ params, inputs, seed }) => {
    const states = recur(inputs[0], Number(params.units) || 50, cell, seed);
    return returnsSequences(params) ? states : lastStep(states);
  };

const BIDIRECTIONAL_MODES: Record<string, string> = { sum: "add", mul: "multiply", ave: "average" };

const bidirectional: Operation = ({ params, inputs, shape, seed }) => {
  const cell: Cell = params.layer_type === "GRU" ? "GRU" : "LSTM";
  const units = Number(params.units) || 50;
  const forward = recur(inputs[0], units, cell, seed);
  const backward = recur(inputs[0], units, cell, seed + 1, true);
  // The backward pass finishes on the first step.
  const both = returnsSequences(params)
    ? [forward, backward]
    : [lastStep(forward), { shape: [units], data: backward.data.slice(0, units) }];
  // Kept apart, the two directions are two outputs. The first stands for both.
  if (params.merge_mode === "None") return both[0];
  const mode = BIDIRECTIONAL_MODES[String(params.merge_mode)] ?? "concat";
  return merge({ params: { mode }, inputs: both, shape, seed });
};

const timeDistributed: Operation = ({ params, inputs, shape, seed }) => {
  const [input] = inputs;
  switch (params.layer_type) {
    case "Activation":
      return activate(input, params.activation);
    case "Dropout":
      return drop(input, Number(params.dropout_rate) || 0.5, seed, input.data.length);
    case "Conv1D":
    case "Conv2D": {
      const steps = shape[0];
      const from = input.shape.slice(1);
      const to = shape.slice(1);
      const frames = Array.from({ length: steps }, (_, t) => {
        const size = sizeOf(from);
        const frame = { shape: from, data: input.data.subarray(t * size, (t + 1) * size) };
        return params.layer_type === "Conv1D"
          ? convolve1D(frame, to, Number(params.kernel_size_1d) || 3, 1, seed)
          : convolve(frame, to, { kernel: pair(params.kernel_size, 3), stride: [1, 1] }, seed);
      });
      return activate(concatenate(frames, shape, 0), params.activation);
    }
    default: {
      const steps = shape[0];
      const flat = { shape: [steps, input.data.length / steps], data: input.data };
      return activate(dense(flat, shape[1], seed), params.activation);
    }
  }
};

/* -------------------------------------------------------------------- output */

const output: Operation = ({ params, inputs, shape, seed }) => {
  const scores = dense(inputs[0], shape[shape.length - 1], seed);
  switch (params.outputType ?? "multiclass") {
    case "multiclass":
      return softmax(scores);
    case "regression":
      return scores;
    default:
      return activate(scores, "sigmoid");
  }
};

export const OPERATIONS: Record<string, Operation> = {
  Output: output,
  Dense: ({ params, inputs, shape, seed }) =>
    activate(dense(inputs[0], shape[shape.length - 1], seed), params.activation),
  Activation: ({ params, inputs }) => activate(inputs[0], params.activation_function || "relu"),

  Conv2D: conv2D,
  SeparableConv2D: conv2D,
  Conv1D: conv1D,
  Conv2DTranspose: conv2DTranspose,

  MaxPool2D: pool("max"),
  AveragePooling2D: pool("average"),
  GlobalAveragePooling2D: globalAverage,

  Flatten: reshape,
  Reshape: reshape,
  ReshapeFlat: reshape,
  Permute: permute,
  ZeroPadding2D: zeroPadding,
  Cropping2D: cropping,
  Merge: merge,

  Dropout: ({ params, inputs, seed }) =>
    drop(inputs[0], rateOf(params), seed, inputs[0].data.length),
  SpatialDropout2D: ({ params, inputs, shape, seed }) =>
    drop(inputs[0], rateOf(params), seed, shape[shape.length - 1]),
  // With one sample, a flat layer can only be normalised as a whole.
  BatchNormalization: ({ inputs, shape }) =>
    normalise(inputs[0], shape.length === 1 ? 1 : shape[shape.length - 1]),
  LayerNormalization: ({ inputs }) => normalise(inputs[0], 1),
  GaussianNoise: ({ params, inputs, seed }) => {
    const random = createRandom(seedFor(seed, 0));
    const amount = Number(params.stddev) || 0.1;
    return {
      shape: inputs[0].shape,
      data: inputs[0].data.map((value) => value + signed(random) * amount * 1.7),
    };
  },

  Embedding: embedding,
  LSTM: recurrent("LSTM"),
  GRU: recurrent("GRU"),
  Bidirectional: bidirectional,
  TimeDistributed: timeDistributed,
};
