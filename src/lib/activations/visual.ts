/**
 * How a layer's output is drawn: feature maps as a sheet of pictures, a
 * sequence as a heat map, a vector as a column of cells. Sizes follow the
 * shape, so a bigger output looks bigger.
 */
import { isFlatImage } from "./samples";
import { peakOf, type Tensor } from "./tensor";

export interface Visual {
  kind: "maps" | "heat" | "column" | "bars" | "blank";
  width: number;
  height: number;
  /** Cells or pictures across and down. */
  columns: number;
  rows: number;
  /** Feature maps left out of the picture. */
  hidden: number;
}

const MAX_MAPS = 32;
const MAP_ROWS = 8;
const MAX_BARS = 16;
/** Pictures with more pixels than this are sampled. */
const MAX_PIXELS = 64;
const MAP_GAP = 1;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const BLANK: Visual = { kind: "blank", width: 112, height: 112, columns: 1, rows: 1, hidden: 0 };

function mapsVisual([height, width, channels]: number[]): Visual {
  const shown = Math.min(channels, MAX_MAPS);
  const columns = Math.ceil(shown / MAP_ROWS);
  const rows = Math.ceil(shown / columns);
  const long = Math.max(height, width);
  const side = channels === 1 ? 168 : channels <= 4 ? 88 : clamp(long * 2, 26, 54);
  // One pixel of gap in the picture, so gaps scale with the maps.
  const scale = side / Math.min(long, MAX_PIXELS);
  const shrink = Math.min(1, MAX_PIXELS / long);
  const mapWidth = Math.max(1, Math.round(width * shrink));
  const mapHeight = Math.max(1, Math.round(height * shrink));
  return {
    kind: "maps",
    width: Math.round((columns * (mapWidth + MAP_GAP) - MAP_GAP) * scale),
    height: Math.round((rows * (mapHeight + MAP_GAP) - MAP_GAP) * scale),
    columns,
    rows,
    hidden: channels - shown,
  };
}

function columnVisual(size: number): Visual {
  const rows = size <= 64 ? size : size <= 1024 ? 64 : 160;
  const columns = Math.min(200, Math.ceil(size / rows));
  const cell = clamp(384 / rows, 2.6, 22);
  return {
    kind: "column",
    width: Math.round(Math.max(14, columns * Math.min(cell, 6))),
    height: Math.round(rows * cell),
    columns,
    rows,
    hidden: 0,
  };
}

export function visualFor(type: string, shape?: number[]): Visual {
  if (!shape || shape.length === 0) return BLANK;
  if (shape.length === 3) return mapsVisual(shape);
  if (shape.length > 3) return BLANK;
  if (shape.length === 2) {
    const [steps, features] = shape;
    return {
      kind: "heat",
      width: clamp(steps * 1.6, 120, 220),
      height: clamp(features * 2, 64, 320),
      columns: Math.min(steps, 256),
      rows: Math.min(features, 160),
      hidden: 0,
    };
  }
  if (type === "Output" && shape[0] <= MAX_BARS) {
    return { kind: "bars", width: 112, height: shape[0] * 24, columns: 1, rows: shape[0], hidden: 0 };
  }
  // A flattened image still reads as one when its rows are put back.
  if ((type === "Input" || type === "Output") && isFlatImage(shape[0])) {
    const side = Math.sqrt(shape[0]);
    return { kind: "column", width: 168, height: 168, columns: side, rows: side, hidden: 0 };
  }
  return columnVisual(shape[0]);
}

/* -------------------------------------------------------------------- colour */

/** Dark to light: quiet values sink into the stage, loud ones glow. */
const STOPS = [
  [17, 18, 24], [43, 33, 110], [156, 40, 120], [240, 96, 66], [255, 196, 96], [255, 248, 214],
];
const LEVELS = 256;

const PALETTE = Array.from({ length: LEVELS }, (_, i) => {
  const at = (i / LEVELS) * (STOPS.length - 1);
  const from = Math.floor(at);
  return STOPS[from].map((value, c) => Math.round(value + (STOPS[from + 1][c] - value) * (at - from)));
});

const levelOf = (value: number) => PALETTE[clamp(Math.floor(value * LEVELS), 0, LEVELS - 1)];

/** The colour of a value from 0 to 1. */
export const heatColor = (value: number) => `rgb(${levelOf(value).join(" ")})`;

/* ------------------------------------------------------------------- drawing */

interface Picture {
  width: number;
  height: number;
  /** Brightness from 0 to 1, or -1 for nothing there. */
  read: (x: number, y: number) => number;
}

function mapsPicture({ shape, data }: Tensor, { columns, rows }: Visual): Picture {
  const [height, width, channels] = shape;
  const shrink = Math.min(1, MAX_PIXELS / Math.max(height, width));
  const mapWidth = Math.max(1, Math.round(width * shrink));
  const mapHeight = Math.max(1, Math.round(height * shrink));
  const shown = Math.min(channels, MAX_MAPS);

  // Each map has its own scale, or one loud filter would hide the others.
  const peaks = new Float32Array(channels);
  data.forEach((value, i) => (peaks[i % channels] = Math.max(peaks[i % channels], Math.abs(value))));
  const loudest = peakOf(peaks);

  return {
    width: columns * (mapWidth + MAP_GAP) - MAP_GAP,
    height: rows * (mapHeight + MAP_GAP) - MAP_GAP,
    read: (x, y) => {
      const column = Math.floor(x / (mapWidth + MAP_GAP));
      const row = Math.floor(y / (mapHeight + MAP_GAP));
      const px = x - column * (mapWidth + MAP_GAP);
      const py = y - row * (mapHeight + MAP_GAP);
      const channel = row * columns + column;
      if (px >= mapWidth || py >= mapHeight || channel >= shown) return -1;
      const pixel = Math.floor(py / shrink) * width + Math.floor(px / shrink);
      const value = Math.abs(data[pixel * channels + channel]);
      return value / Math.max(peaks[channel], loudest * 0.15);
    },
  };
}

function heatPicture({ shape, data }: Tensor, { columns, rows }: Visual): Picture {
  const [steps, features] = shape;
  const peak = peakOf(data);
  return {
    width: columns,
    height: rows,
    read: (x, y) =>
      Math.abs(
        data[Math.floor((x * steps) / columns) * features + Math.floor((y * features) / rows)]
      ) / peak,
  };
}

function columnPicture({ data }: Tensor, { columns, rows }: Visual): Picture {
  const peak = peakOf(data);
  const step = Math.max(1, data.length / (columns * rows));
  return {
    width: columns,
    height: rows,
    read: (x, y) => {
      const index = Math.floor((y * columns + x) * step);
      return index < data.length ? Math.abs(data[index]) / peak : -1;
    },
  };
}

/** Draw an output at one canvas pixel per value. CSS scales it up. */
export function paint(canvas: HTMLCanvasElement, tensor: Tensor, visual: Visual) {
  const make = { maps: mapsPicture, heat: heatPicture, column: columnPicture }[
    visual.kind as "maps" | "heat" | "column"
  ];
  const context = canvas.getContext("2d");
  if (!make || !context) return;
  const { width, height, read } = make(tensor, visual);
  canvas.width = width;
  canvas.height = height;
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = read(x, y);
      if (value < 0) continue;
      const [red, green, blue] = levelOf(value);
      image.data.set([red, green, blue, 255], (y * width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
}

/** The strongest feature map alone, for pictures too small to show a sheet. */
export function strongestMap({ shape, data }: Tensor): Tensor {
  if (shape.length !== 3) return { shape, data };
  const [height, width, channels] = shape;
  const energy = new Float32Array(channels);
  data.forEach((value, i) => (energy[i % channels] += Math.abs(value)));
  const best = energy.indexOf(Math.max(...energy));
  return {
    shape: [height, width, 1],
    data: Float32Array.from({ length: height * width }, (_, i) => data[i * channels + best]),
  };
}

/* --------------------------------------------------------------------- wires */

export interface Strand {
  /** Distance from the middle of the picture. */
  y: number;
  /** How active this part of the output is, from 0 to 1. */
  strength: number;
}

const MAX_STRANDS = 32;

/** Where wires leave or enter a picture, and how strongly each one carries. */
export function strandsOf(visual: Visual, tensor?: Tensor): Strand[] {
  const count = visual.kind === "blank" ? 1 : Math.min(MAX_STRANDS, visual.rows);
  const totals = new Float32Array(count);
  if (tensor) {
    const { data, shape } = tensor;
    const channels = shape[shape.length - 1];
    const byChannel = visual.kind === "maps" || visual.kind === "heat";
    const shown = visual.kind === "maps" ? visual.rows * visual.columns : channels;
    for (let i = 0; i < data.length; i++) {
      const place = byChannel ? (i % channels) / shown : i / data.length;
      if (place < 1) totals[Math.floor(place * count)] += Math.abs(data[i]);
    }
  }
  const peak = peakOf(totals);
  return Array.from(totals, (total, i) => ({
    y: ((i + 0.5) / count - 0.5) * visual.height,
    strength: tensor ? total / peak : 0.8,
  }));
}
