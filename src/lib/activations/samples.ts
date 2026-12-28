/**
 * What goes into the network: a handwritten digit for images, and made-up but
 * typical rows, signals and token ids for everything else.
 */
import { createRandom, signed } from "./random";
import { createTensor, type Tensor } from "./tensor";

type Point = [x: number, y: number];

/** Pen strokes in a unit square. Points are joined by a smooth curve. */
const DIGITS: Point[][][] = [
  [[[0.52, 0.17], [0.33, 0.27], [0.27, 0.52], [0.35, 0.78], [0.52, 0.84], [0.69, 0.73], [0.73, 0.47], [0.66, 0.25], [0.52, 0.17]]],
  [[[0.38, 0.32], [0.48, 0.25], [0.55, 0.16], [0.54, 0.5], [0.52, 0.85]]],
  [[[0.31, 0.33], [0.38, 0.2], [0.54, 0.16], [0.68, 0.28], [0.62, 0.47], [0.46, 0.65], [0.3, 0.81]], [[0.3, 0.81], [0.5, 0.78], [0.73, 0.81]]],
  [[[0.31, 0.24], [0.46, 0.16], [0.65, 0.22], [0.65, 0.39], [0.45, 0.49]], [[0.45, 0.49], [0.68, 0.55], [0.7, 0.73], [0.52, 0.85], [0.29, 0.77]]],
  [[[0.42, 0.16], [0.35, 0.38], [0.28, 0.58], [0.5, 0.58], [0.74, 0.55]], [[0.63, 0.35], [0.61, 0.6], [0.57, 0.86]]],
  [[[0.7, 0.18], [0.55, 0.19], [0.38, 0.2], [0.35, 0.34], [0.33, 0.48]], [[0.33, 0.48], [0.5, 0.42], [0.68, 0.52], [0.68, 0.72], [0.52, 0.84], [0.3, 0.79]]],
  [[[0.62, 0.16], [0.42, 0.34], [0.32, 0.58], [0.37, 0.78], [0.54, 0.84], [0.69, 0.72], [0.64, 0.55], [0.48, 0.52], [0.34, 0.66]]],
  [[[0.28, 0.21], [0.5, 0.2], [0.72, 0.19]], [[0.72, 0.19], [0.6, 0.42], [0.5, 0.62], [0.43, 0.85]]],
  [[[0.52, 0.49], [0.35, 0.36], [0.38, 0.2], [0.54, 0.15], [0.67, 0.25], [0.62, 0.39], [0.5, 0.49], [0.34, 0.61], [0.34, 0.78], [0.5, 0.85], [0.68, 0.76], [0.67, 0.61], [0.52, 0.49]]],
  [[[0.67, 0.34], [0.52, 0.46], [0.35, 0.4], [0.35, 0.23], [0.52, 0.15], [0.67, 0.25], [0.67, 0.4], [0.64, 0.62], [0.58, 0.85]]],
];

const PEN = 0.052;
const SAMPLES_PER_SPAN = 8;

/** Catmull-Rom: a curve through every point of a stroke. */
function smooth(points: Point[]): Point[] {
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const line: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < SAMPLES_PER_SPAN; step++) {
      const t = step / SAMPLES_PER_SPAN;
      const blend = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      line.push([blend(0), blend(1)]);
    }
  }
  return [...line, at(points.length - 1)];
}

function distance(x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

function drawDigit(digit: number, height: number, width: number, channels: number): Tensor {
  const image = createTensor([height, width, channels]);
  const strokes = DIGITS[digit].map(smooth);
  const side = Math.min(height, width);
  const softness = Math.max(1 / side, 0.012);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = (column + 0.5 - (width - side) / 2) / side;
      const y = (row + 0.5 - (height - side) / 2) / side;
      let nearest = Infinity;
      for (const stroke of strokes) {
        for (let i = 1; i < stroke.length; i++) {
          nearest = Math.min(nearest, distance(x, y, stroke[i - 1], stroke[i]));
        }
      }
      const ink = Math.min(1, Math.max(0, (PEN - nearest) / softness + 0.5));
      for (let c = 0; c < channels; c++) {
        // Colour channels see the same ink under a different light.
        const light = channels === 1 ? 1 : 0.55 + 0.45 * Math.sin(x * 3 + y * 2 + c * 2.1);
        image.data[(row * width + column) * channels + c] = ink * light;
      }
    }
  }
  return image;
}

/** A flat vector this long is almost always a flattened square image. */
export const isFlatImage = (size: number) => size >= 100 && Number.isInteger(Math.sqrt(size));

function signals(steps: number, features: number, random: () => number): Tensor {
  const signal = createTensor([steps, features]);
  for (let f = 0; f < features; f++) {
    const speed = 1 + random() * 7;
    const phase = random() * Math.PI * 2;
    const gain = 0.3 + random() * 0.7;
    for (let t = 0; t < steps; t++) {
      signal.data[t * features + f] =
        gain * Math.sin((t / steps) * speed * Math.PI * 2 + phase) + signed(random) * 0.08;
    }
  }
  return signal;
}

/** Whether the digit picker changes what this input feeds the network. */
export function showsDigit(params: Record<string, unknown>, shape: number[]): boolean {
  const kind = String(params.inputType ?? "image_grayscale");
  return kind.startsWith("image") || (kind === "flat_data" && isFlatImage(shape[0]));
}

export function createSample(
  params: Record<string, unknown>,
  shape: number[],
  digit: number
): Tensor {
  const random = createRandom(97 + digit);
  if (showsDigit(params, shape)) {
    if (shape.length === 3) return drawDigit(digit, shape[0], shape[1], shape[2]);
    const side = Math.sqrt(shape[0]);
    return { shape, data: drawDigit(digit, side, side, 1).data };
  }
  if (shape.length === 2) return signals(shape[0], shape[1], random);

  const row = createTensor(shape);
  const isTokens = params.inputType === "sequence_indices";
  for (let i = 0; i < row.data.length; i++) {
    // Common words have low ids, so most tokens are small numbers.
    row.data[i] = isTokens ? 1 + Math.floor(random() ** 3 * 2000) : signed(random);
  }
  return row;
}
