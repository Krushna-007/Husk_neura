/** Layer categories: their names and their order in the library. */
import { getLayersByCategory } from "./layer-definitions";

const CATEGORIES = [
  { key: "input_output", name: "Input and output" },
  { key: "core", name: "Core" },
  { key: "convolutional", name: "Convolution" },
  { key: "pooling", name: "Pooling" },
  { key: "transformation", name: "Reshape and merge" },
  { key: "regularization", name: "Regularization" },
  { key: "sequence", name: "Sequence" },
];

/** Every category with the layer types it holds. */
export function getLayerCategories() {
  return CATEGORIES.map((category) => ({
    ...category,
    layerTypes: getLayersByCategory(category.key).map(({ type }) => type),
  }));
}
