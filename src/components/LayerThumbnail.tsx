/** Small pictures of an output, for lists and for the library. */
import { useMemo } from "react";

import { cn } from "@/lib/utils";
import { layerThumbnail } from "../lib/activations/thumbnails";
import type { Tensor } from "../lib/activations";
import { isFlatImage } from "../lib/activations/samples";
import { strongestMap, type Visual } from "../lib/activations/visual";
import { useUiStore } from "../lib/ui-store";
import { ActivationPicture } from "./ActivationPicture";

/** Vectors are folded into a block here: a one-cell column would be a hairline. */
function smallVisual({ shape }: Tensor): Visual {
  const base = { width: 0, height: 0, hidden: 0 };
  if (shape.length === 3) return { ...base, kind: "maps", columns: 1, rows: 1 };
  if (shape.length === 2) return { ...base, kind: "heat", columns: shape[0], rows: shape[1] };
  if (shape[0] <= 16) return { ...base, kind: "bars", columns: 1, rows: shape[0] };
  if (isFlatImage(shape[0])) {
    const side = Math.min(64, Math.sqrt(shape[0]));
    return { ...base, kind: "column", columns: side, rows: side };
  }
  const columns = shape[0] >= 256 ? 16 : 8;
  return { ...base, kind: "column", columns, rows: Math.min(columns * 2, Math.ceil(shape[0] / columns)) };
}

interface ThumbnailProps {
  tensor?: Tensor | null;
  size: number;
  className?: string;
}

export function Thumbnail({ tensor, size, className }: ThumbnailProps) {
  const map = useMemo(() => tensor && strongestMap(tensor), [tensor]);
  const visual = useMemo(() => map && smallVisual(map), [map]);
  return (
    <span className={cn("grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      {map && visual && (
        <ActivationPicture
          tensor={map}
          visual={visual}
          width={visual.kind === "column" && visual.columns < visual.rows ? size / 2 : size}
          height={size}
        />
      )}
    </span>
  );
}

/** What a layer type does to the current sample. */
export function LayerThumbnail({ type, ...props }: { type: string; size: number; className?: string }) {
  const digit = useUiStore((state) => state.digit);
  return <Thumbnail tensor={layerThumbnail(type, digit)} {...props} />;
}
