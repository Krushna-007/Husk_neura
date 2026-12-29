// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Where every layer stands on the stage. */
import type { Reading } from "./network";
import { sheetSize } from "./picture";

export type ColumnId = "input" | "conv1" | "relu1" | "pool1" | "conv2" | "pool2" | "flat" | "dense1" | "output";

interface ColumnPlan {
  id: ColumnId;
  name: string;
  shape: number[];
  columns: number;
  scale: number;
  /** The lesson step that is about this layer. */
  step: number;
}

const PLAN: ColumnPlan[] = [
  { id: "input", name: "Picture", shape: [28, 28, 1], columns: 1, scale: 8, step: 1 },
  { id: "conv1", name: "Convolution", shape: [28, 28, 8], columns: 2, scale: 4, step: 2 },
  { id: "relu1", name: "ReLU", shape: [28, 28, 8], columns: 2, scale: 4, step: 3 },
  { id: "pool1", name: "Max pooling", shape: [14, 14, 8], columns: 2, scale: 5, step: 4 },
  { id: "conv2", name: "Convolution", shape: [14, 14, 16], columns: 2, scale: 4, step: 5 },
  { id: "pool2", name: "Max pooling", shape: [7, 7, 16], columns: 2, scale: 6, step: 5 },
  { id: "flat", name: "Flatten", shape: [784], columns: 8, scale: 5, step: 6 },
  { id: "dense1", name: "Dense", shape: [32], columns: 1, scale: 15, step: 7 },
  { id: "output", name: "Answer", shape: [10], columns: 1, scale: 1, step: 8 },
];

export const GAP = 1;
const BETWEEN = 104;
const OUTPUT = { width: 176, height: 430 };

export interface Column extends ColumnPlan {
  x: number;
  y: number;
  width: number;
  height: number;
}

const sized = PLAN.map((plan) => {
  if (plan.id === "output") return { ...plan, ...OUTPUT };
  const { width, height } = sheetSize(plan.shape, { columns: plan.columns, gap: GAP });
  return { ...plan, width: width * plan.scale, height: height * plan.scale };
});

export const HEIGHT = Math.max(...sized.map(({ height }) => height));

let edge = 0;
export const COLUMNS: Column[] = sized.map((column) => {
  const x = edge;
  edge += column.width + BETWEEN;
  return { ...column, x, y: (HEIGHT - column.height) / 2 };
});
export const WIDTH = edge - BETWEEN;

export const columnOf = (id: ColumnId) => COLUMNS.find((column) => column.id === id)!;
export const valuesOf = (reading: Reading, id: ColumnId) => reading[id];

/** The layers each step looks at, from the first to the last. Step 9 sees all of them. */
export const FOCUS: Record<number, [ColumnId, ColumnId]> = {
  1: ["input", "input"],
  2: ["input", "conv1"],
  3: ["conv1", "relu1"],
  4: ["relu1", "pool1"],
  5: ["pool1", "pool2"],
  6: ["pool2", "flat"],
  7: ["flat", "dense1"],
  8: ["dense1", "output"],
  9: ["input", "output"],
};
