// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** Kinds of layers: their names, their order and their colours. */
import { getLayerDefinition, getLayersByCategory } from "./layer-definitions";

const CATEGORIES = [
  { key: "input_output", name: "Input and output", hue: "var(--kind-io)" },
  { key: "core", name: "Core", hue: "var(--kind-core)" },
  { key: "convolutional", name: "Convolution", hue: "var(--kind-convolution)" },
  { key: "pooling", name: "Pooling", hue: "var(--kind-pooling)" },
  { key: "transformation", name: "Reshape and merge", hue: "var(--kind-reshape)" },
  { key: "regularization", name: "Regularization", hue: "var(--kind-regularization)" },
  { key: "sequence", name: "Sequence", hue: "var(--kind-sequence)" },
];

export function categoryOf(type: string) {
  const key = getLayerDefinition(type)?.metadata.category;
  return CATEGORIES.find((category) => category.key === key) ?? CATEGORIES[1];
}

/** Sets the colour that `.kind-*` classes and drawings pick up. */
export const kindStyle = (type: string) => ({ "--kind": categoryOf(type).hue }) as React.CSSProperties;

/** Every category with the layer types it holds. */
export function getLayerCategories() {
  return CATEGORIES.map((category) => ({
    ...category,
    layerTypes: getLayersByCategory(category.key).map(({ type }) => type),
  }));
}
