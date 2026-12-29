// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { describe, expect, it } from "vitest";

import { EXAMPLES, fitDigit, MISTAKES, read, SAMPLES } from "./network";

describe("the digit network", () => {
  it("reads every sample the way the trained network did, mistakes included", () => {
    for (const { pixels, guess, confidence } of SAMPLES) {
      const reading = read(pixels);
      expect(reading.guess).toBe(guess);
      expect(reading.confidence).toBeCloseTo(confidence, 1);
    }
    expect(MISTAKES).toHaveLength(6);
    expect(EXAMPLES.map(({ label }) => label)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("gives the shapes the lesson talks about, and shares that add up to 1", () => {
    const reading = read(EXAMPLES[3].pixels);
    expect(reading.conv1.shape).toEqual([28, 28, 8]);
    expect(reading.pool1.shape).toEqual([14, 14, 8]);
    expect(reading.conv2.shape).toEqual([14, 14, 16]);
    expect(reading.pool2.shape).toEqual([7, 7, 16]);
    expect(reading.dense1.shape).toEqual([32]);
    expect(reading.output.data.reduce((a, b) => a + b)).toBeCloseTo(1, 5);
  });
});

describe("fitting a drawing", () => {
  /** A sample drawn 5 times as large, in a corner of the pad. */
  const enlarge = (pixels: Float32Array) =>
    Float32Array.from({ length: 140 * 140 }, (_, i) => pixels[Math.floor(i / 140 / 5) * 28 + Math.floor((i % 140) / 5)]);

  it("keeps every clear digit readable", () => {
    for (const { pixels, label } of EXAMPLES) expect(read(fitDigit(enlarge(pixels), 140)).guess).toBe(label);
  });

  it("leaves an empty pad empty and survives a single dot", () => {
    expect(fitDigit(new Float32Array(140 * 140), 140).every((value) => value === 0)).toBe(true);
    const dot = new Float32Array(140 * 140);
    dot[0] = 1;
    expect(fitDigit(dot, 140).some((value) => value > 0)).toBe(true);
  });
});
