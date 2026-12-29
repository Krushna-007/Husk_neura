// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** How layers, settings and shapes read on screen. */
import { getLayerDefinition } from "./layer-definitions";
import { getDefaultParams, getLayerFormSpec, type LayerParamValue } from "./layers/parameters";

export interface CardSetting {
  label: string;
  value: string;
}

/** The settings worth a place on a card, most telling first. */
const ON_CARD: [key: string, label: string][] = [
  ["inputType", "data"],
  ["outputType", "predicts"],
  ["layer_type", "wraps"],
  ["filters", "filters"],
  ["units", "units"],
  ["mode", "by"],
  ["activation_function", "curve"],
  ["kernel_size", "kernel"],
  ["pool_size", "window"],
  ["strides", "stride"],
  ["activation", "then"],
  ["rate", "drops"],
  ["stddev", "spread"],
  ["input_dim", "words"],
  ["output_dim", "size"],
  ["target_shape", "to"],
  ["dims", "order"],
  ["cropping", "cuts"],
  ["padding", "padding"],
  ["momentum", "momentum"],
  ["epsilon", "epsilon"],
];
const MAX_ON_CARD = 4;

const WORDS: Record<string, string> = {
  image_grayscale: "grayscale image",
  image_color: "colour image",
  image_custom: "image",
  flat_data: "a row of numbers",
  sequence: "a sequence",
  sequence_indices: "word numbers",
  multiclass: "one class of many",
  binary: "yes or no",
  regression: "a number",
  multilabel: "several labels",
};

/** "(3,3)" reads as 3 × 3. */
export function readable(key: string, value: LayerParamValue): string {
  const text = String(value);
  if (key === "rate") return `${Math.round(Number(value) * 100)}%`;
  const pair = text.match(/^\(\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  if (pair && key !== "dims") return `${pair[1]} × ${pair[2]}`;
  return WORDS[text] ?? text;
}

export function cardSettings(type: string, given?: Record<string, unknown>): CardSetting[] {
  const params = { ...getDefaultParams(type), ...given } as Record<string, LayerParamValue>;
  const visible = new Set(
    getLayerFormSpec(type)
      .filter(({ show }) => !show || show(params))
      .map(({ key }) => key)
  );
  return ON_CARD.flatMap(([key, label]) => {
    const value = params[key];
    if (!visible.has(key) || value === undefined || value === "") return [];
    // What a layer does when it is left alone is not news.
    if (key === "activation" && value === "linear") return [];
    if (key === "strides" && /^\(?1(,\s*1\))?$/.test(String(value))) return [];
    return [{ label, value: readable(key, value) }];
  }).slice(0, MAX_ON_CARD);
}

export const shapeText = (shape?: number[] | null) => shape?.join(" × ") ?? "";

/** "GlobalAveragePooling2D" is one word to Keras and three to everyone else. */
export const describeLayer = (type: string) => getLayerDefinition(type)?.metadata.description ?? "";

/** What a layer does in a few words, short enough for the palette. */
const BLURBS: Record<string, string> = {
  Input: "Where your data comes in",
  Output: "The answer it gives",
  Dense: "Connects every value",
  Activation: "Bends the signal",
  Conv2D: "Finds patterns in images",
  Conv1D: "Finds patterns over time",
  Conv2DTranspose: "Learns to enlarge images",
  SeparableConv2D: "A lighter Conv2D",
  ZeroPadding2D: "Adds an empty border",
  Cropping2D: "Cuts off the border",
  MaxPool2D: "Keeps the strongest",
  AveragePooling2D: "Averages each block",
  GlobalAveragePooling2D: "One average per channel",
  ReshapeFlat: "Reorders a flat row",
  Flatten: "Lays values in one row",
  Reshape: "Changes the shape",
  Permute: "Swaps dimensions",
  Merge: "Joins two branches",
  Dropout: "Drops values at random",
  BatchNormalization: "Evens out each batch",
  LayerNormalization: "Evens out each example",
  GaussianNoise: "Adds random noise",
  SpatialDropout2D: "Drops whole channels",
  Embedding: "Turns words into numbers",
  LSTM: "Remembers a sequence",
  GRU: "A lighter LSTM",
  Bidirectional: "Reads both directions",
  TimeDistributed: "Same layer, every step",
};

export const blurbOf = (type: string) => BLURBS[type] ?? describeLayer(type);
