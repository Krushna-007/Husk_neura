/** What each layer does to a small sample, for the library and the tour. */
import { getLayerDefinition } from "../layer-definitions";
import { getDefaultParams } from "../layers/parameters";
import { runLayer, type Tensor } from "./index";
import { createSample } from "./samples";

const thumbnails = new Map<string, Tensor | null>();

/** Deep enough to look like the middle of a network, small enough to be instant. */
function samples(digit: number): Tensor[] {
  return [
    createSample({}, [28, 28, 1], digit),
    createSample({ inputType: "sequence" }, [24, 12], digit),
    createSample({ inputType: "flat_data" }, [96], digit),
  ];
}

/** Layers that are clearer on an input other than the first one they accept. */
const PREFERRED: Record<string, number> = { Dense: 2, Output: 2, TimeDistributed: 1, Permute: 1 };

function draw(type: string, digit: number): Tensor | null {
  const inputs = samples(digit);
  if (type === "Input") return inputs[0];
  if (type === "Embedding") {
    const tokens = createSample({ inputType: "sequence_indices" }, [16], digit);
    return runLayer(type, { ...getDefaultParams(type), output_dim: 16 }, [tokens], 1);
  }

  const definition = getLayerDefinition(type);
  const params: Record<string, unknown> = { ...getDefaultParams(type) };
  if (params.filters) params.filters = 8;
  if (params.units) params.units = 48;
  if (type === "Merge") params.mode = "add";
  // The states over time say more than the last one alone.
  if ("return_sequences" in params) params.return_sequences = "true";

  const first = PREFERRED[type];
  const order = first === undefined ? inputs : [inputs[first], ...inputs];
  for (const input of order) {
    const pair = type === "Merge" ? [input, createSample({}, [28, 28, 1], (digit + 4) % 10)] : [input];
    const shapes = pair.map(({ shape }) => shape);
    if (!definition?.validateInputs(shapes, params).isValid) continue;
    const result = runLayer(type, params, pair, 1);
    if (result) return result;
  }
  return null;
}

export function layerThumbnail(type: string, digit: number): Tensor | null {
  const key = `${type}-${digit}`;
  let thumbnail = thumbnails.get(key);
  if (thumbnail === undefined) {
    thumbnail = draw(type, digit);
    thumbnails.set(key, thumbnail);
  }
  return thumbnail;
}
