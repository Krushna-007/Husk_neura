// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** How the network will be trained. Saved with the project and written into its code. */

export type Optimizer = "adam" | "adamw" | "sgd" | "rmsprop";
export type Loss = "auto" | "categorical" | "sparse" | "binary" | "mse" | "mae" | "huber";

export interface Training {
  optimizer: Optimizer;
  learningRate: number;
  /** Only SGD uses it. */
  momentum: number;
  weightDecay: number;
  loss: Loss;
  epochs: number;
  batchSize: number;
  /** Share of the data kept aside to check on. */
  validation: number;
  /** Stop after this many epochs without progress. 0 never stops early. */
  patience: number;
}

export const DEFAULT_TRAINING: Training = {
  optimizer: "adam",
  learningRate: 0.001,
  momentum: 0.9,
  weightDecay: 0,
  loss: "auto",
  epochs: 10,
  batchSize: 32,
  validation: 0.1,
  patience: 0,
};

export const OPTIMIZERS: { value: Optimizer; label: string }[] = [
  { value: "adam", label: "Adam" },
  { value: "adamw", label: "AdamW" },
  { value: "sgd", label: "SGD" },
  { value: "rmsprop", label: "RMSprop" },
];

export const LOSSES: { value: Loss; label: string }[] = [
  { value: "auto", label: "Fits the output" },
  { value: "categorical", label: "Cross-entropy, one-hot labels" },
  { value: "sparse", label: "Cross-entropy, number labels" },
  { value: "binary", label: "Binary cross-entropy" },
  { value: "mse", label: "Mean squared error" },
  { value: "mae", label: "Mean absolute error" },
  { value: "huber", label: "Huber" },
];

const RANGES: Partial<Record<keyof Training, [min: number, max: number]>> = {
  learningRate: [0.000001, 1],
  momentum: [0, 0.999],
  weightDecay: [0, 1],
  epochs: [1, 1000],
  batchSize: [1, 4096],
  validation: [0, 0.5],
  patience: [0, 50],
};

/** Settings read from a file, with anything missing or out of range set right. */
export function readTraining(data: unknown): Training {
  if (typeof data !== "object" || data === null) return DEFAULT_TRAINING;
  const given = data as Record<string, unknown>;
  const training = { ...DEFAULT_TRAINING };
  for (const [key, [min, max]] of Object.entries(RANGES)) {
    const value = Number(given[key]);
    if (given[key] === undefined || !Number.isFinite(value)) continue;
    Object.assign(training, { [key]: Math.min(max, Math.max(min, value)) });
  }
  if (OPTIMIZERS.some(({ value }) => value === given.optimizer)) training.optimizer = given.optimizer as Optimizer;
  if (LOSSES.some(({ value }) => value === given.loss)) training.loss = given.loss as Loss;
  return training;
}
