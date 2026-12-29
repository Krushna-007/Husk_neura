// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Values as colour. Warm is positive, cold is negative, dark is close to zero.
 * Every layer is a sheet of maps: one square of pixels for each filter.
 */
import type { Tensor } from "./network";

type Colour = [number, number, number];

const WARM: Colour[] = [[20, 21, 26], [104, 42, 30], [226, 98, 52], [255, 186, 92], [255, 247, 218]];
const COLD: Colour[] = [[20, 21, 26], [26, 54, 116], [54, 122, 216], [130, 198, 255], [224, 243, 255]];

function mix(stops: Colour[], at: number): Colour {
  const place = Math.min(0.9999, Math.max(0, at)) * (stops.length - 1);
  const from = Math.floor(place);
  return stops[from].map((value, i) => Math.round(value + (stops[from + 1][i] - value) * (place - from))) as Colour;
}

/** From -1 to 1. */
export const colourOf = (value: number) => mix(value < 0 ? COLD : WARM, Math.abs(value));
export const cssColour = (value: number) => `rgb(${colourOf(value).join(" ")})`;
/** Text that can be read on that colour. */
export const inkOn = (value: number) => (Math.abs(value) > 0.55 ? "#14151a" : "#eceae4");

export const peakOf = (values: ArrayLike<number>) => {
  let peak = 0;
  for (let i = 0; i < values.length; i++) peak = Math.max(peak, Math.abs(values[i]));
  return peak || 1;
};

export interface Sheet {
  /** Maps side by side. */
  columns: number;
  /** Empty pixels between maps. */
  gap: number;
}

/** A row of numbers is drawn as one map, `columns` wide. */
const mapShape = ({ shape }: Tensor, columns: number) =>
  shape.length === 3 ? shape : [Math.ceil(shape[0] / columns), columns, 1];

export function sheetSize(shape: number[], { columns, gap }: Sheet) {
  const [height, width, maps] = mapShape({ shape, data: new Float32Array() }, columns);
  const across = shape.length === 3 ? columns : 1;
  const down = Math.ceil(maps / across);
  return { width: across * (width + gap) - gap, height: down * (height + gap) - gap };
}

/** Where a map starts on its sheet, in pixels. */
export const mapOrigin = (shape: number[], { columns, gap }: Sheet, map: number) =>
  shape.length === 3
    ? { x: (map % columns) * (shape[1] + gap), y: Math.floor(map / columns) * (shape[0] + gap) }
    : { x: 0, y: 0 };

/** One canvas pixel for each value. CSS scales it up without smoothing. */
export function paintSheet(canvas: HTMLCanvasElement, tensor: Tensor, sheet: Sheet) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = sheetSize(tensor.shape, sheet);
  const [mapHeight, mapWidth, maps] = mapShape(tensor, sheet.columns);
  canvas.width = width;
  canvas.height = height;
  const image = context.createImageData(width, height);

  // A quiet map keeps some of its own scale, or one loud filter would hide it.
  const loudest = peakOf(tensor.data);
  const peaks = Array.from({ length: maps }, () => loudest * 0.25);
  tensor.data.forEach((value, i) => (peaks[i % maps] = Math.max(peaks[i % maps], Math.abs(value))));

  for (let map = 0; map < maps; map++) {
    const origin = mapOrigin(tensor.shape, sheet, map);
    for (let y = 0; y < mapHeight; y++) {
      for (let x = 0; x < mapWidth; x++) {
        const value = tensor.data[(y * mapWidth + x) * maps + map];
        const at = ((origin.y + y) * width + origin.x + x) * 4;
        image.data.set([...colourOf(value / peaks[map]), 255], at);
      }
    }
  }
  context.putImageData(image, 0, 0);
}
