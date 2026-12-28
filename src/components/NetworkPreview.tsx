/** A whole template in one picture, every layer running on the current sample. */
import { useMemo } from "react";

import { computeActivations } from "../lib/activations";
import { visualFor } from "../lib/activations/visual";
import { parseGraphToDAG } from "../lib/dag-parser";
import { analyseNetwork } from "../lib/network-status";
import type { NetworkTemplate } from "../lib/templates";
import { useUiStore } from "../lib/ui-store";
import { ActivationPicture } from "./ActivationPicture";
import { Thumbnail } from "./LayerThumbnail";

const GAP = 8;
const MIN_SIDE = 5;
/** Below this whole feature sheets turn to noise, so each layer shows one map. */
const SHEETS_FROM = 100;

interface NetworkPreviewProps {
  template: NetworkTemplate;
  width: number;
  height: number;
}

export function NetworkPreview({ template, width, height }: NetworkPreviewProps) {
  const digit = useUiStore((state) => state.digit);
  const layers = useMemo(() => {
    const { nodes, edges } = template.network;
    const dag = parseGraphToDAG(nodes, edges);
    const { shapes } = analyseNetwork(nodes, edges);
    const results = computeActivations(dag, shapes, digit);
    return dag.orderedNodes.map(({ id, type }) => ({
      id,
      tensor: results.get(id),
      visual: visualFor(type, shapes.get(id)),
    }));
  }, [template, digit]);

  const room = width - GAP * (layers.length - 1);
  if (height < SHEETS_FROM) {
    const size = Math.floor(Math.min(height, room / layers.length));
    return (
      <span aria-hidden className="flex shrink-0 items-center" style={{ height, gap: GAP }}>
        {layers.map(({ id, tensor }) => (
          <Thumbnail key={id} tensor={tensor} size={size} />
        ))}
      </span>
    );
  }

  const across = layers.reduce((total, { visual }) => total + visual.width, 0);
  const tallest = Math.max(...layers.map(({ visual }) => visual.height));
  const scale = Math.min(room / across, height / tallest);

  return (
    <span aria-hidden className="flex items-center" style={{ height, gap: GAP }}>
      {layers.map(({ id, tensor, visual }) => (
        <ActivationPicture
          key={id}
          tensor={tensor}
          visual={visual}
          width={Math.max(MIN_SIDE, visual.width * scale)}
          height={Math.max(MIN_SIDE, visual.height * scale)}
          className="shrink-0"
        />
      ))}
    </span>
  );
}
