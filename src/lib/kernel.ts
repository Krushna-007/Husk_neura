// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** One 3 by 3 filter over a picture: what a single convolution filter does. */

export interface Grey {
  width: number;
  height: number;
  /** Brightness from 0 to 1, row by row. */
  values: Float32Array;
}

/** Nine weights, row by row. */
export type Kernel = number[];

export const KERNELS: { name: string; finds: string; kernel: Kernel }[] = [
  { name: "Upright edges", finds: "places where dark meets light from left to right", kernel: [-1, 0, 1, -2, 0, 2, -1, 0, 1] },
  { name: "Flat edges", finds: "places where dark meets light from top to bottom", kernel: [-1, -2, -1, 0, 0, 0, 1, 2, 1] },
  { name: "Outline", finds: "every edge and small mark, in any direction", kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1] },
  { name: "Blur", finds: "the big shapes, by averaging the small ones away", kernel: [1, 2, 1, 2, 4, 2, 1, 2, 1] },
];

/** Brightness of a picture. Clear pixels count as black. */
export function toGrey({ width, height, data }: Pick<ImageData, "width" | "height" | "data">): Grey {
  const values = new Float32Array(width * height);
  for (let i = 0; i < values.length; i++) {
    const at = i * 4;
    values[i] = ((0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2]) / 255) * (data[at + 3] / 255);
  }
  return { width, height, values };
}

/** The answer has the size of the picture. Outside the picture is black. */
export function applyKernel({ width, height, values }: Grey, kernel: Kernel): Float32Array {
  const answer = new Float32Array(values.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let row = -1; row <= 1; row++) {
        const from = y + row;
        if (from < 0 || from >= height) continue;
        for (let column = -1; column <= 1; column++) {
          const at = x + column;
          if (at >= 0 && at < width) sum += values[from * width + at] * kernel[(row + 1) * 3 + column + 1];
        }
      }
      answer[y * width + x] = sum;
    }
  }
  return answer;
}

/** A value most of the picture stays under, so one bright spot does not hide the rest. */
export function loudness(values: Float32Array): number {
  const sizes = values.map(Math.abs).filter((value) => value > 0.01).sort();
  return sizes[Math.floor(sizes.length * 0.97)] || 1;
}
