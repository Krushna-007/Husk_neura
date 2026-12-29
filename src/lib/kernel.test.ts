// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { applyKernel, KERNELS, loudness, toGrey } from "./kernel";

const [upright, flat, outline] = KERNELS.map(({ kernel }) => kernel);
/** Left half black, right half white. */
const halves = { width: 6, height: 5, values: Float32Array.from({ length: 30 }, (_, i) => (i % 6 < 3 ? 0 : 1)) };

describe("applyKernel", () => {
  it("finds an upright edge with the upright filter only", () => {
    expect(applyKernel(halves, upright)[2 * 6 + 2]).toBe(4);
    expect(applyKernel(halves, flat)[2 * 6 + 2]).toBe(0);
  });

  it("gives nothing where the picture does not change", () => {
    expect(applyKernel(halves, outline)[2 * 6 + 4]).toBe(0);
  });

  it("copies the picture when only the middle weight is one", () => {
    expect(applyKernel(halves, [0, 0, 0, 0, 1, 0, 0, 0, 0])).toEqual(halves.values);
  });
});

describe("toGrey", () => {
  it("reads clear pixels as black", () => {
    const data = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 0]);
    const { values } = toGrey({ width: 2, height: 1, data });
    expect(values[0]).toBeCloseTo(1);
    expect(values[1]).toBe(0);
  });
});

it("loudness never returns zero", () => {
  expect(loudness(new Float32Array(9))).toBe(1);
});
