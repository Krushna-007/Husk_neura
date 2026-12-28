/** A layer on the stage: the picture of its output, with its name underneath. */
import { memo, useMemo } from "react";
import { Handle, Position } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { showsDigit } from "../lib/activations";
import { visualFor } from "../lib/activations/visual";
import { getParameterDisplayValues } from "../lib/layer-display";
import { layerSize } from "../lib/layer-size";
import { getDefaultParams, type LayerParamValue } from "../lib/layers/parameters";
import { ActivationPicture } from "./ActivationPicture";
import { DigitPicker } from "./DigitPicker";
import { useNetwork } from "./NetworkContext";
import { Icon } from "./ui/icon";

interface LayerNodeProps {
  id: string;
  selected?: boolean;
  data: {
    type: string;
    params?: Record<string, LayerParamValue>;
    hasShapeError?: boolean;
    shapeErrorMessage?: string;
  };
}

export const LayerNode = memo(function LayerNode({ id, data, selected }: LayerNodeProps) {
  const { type, params = getDefaultParams(type) } = data;
  const { loose, shapes, activations } = useNetwork();

  const shape = shapes.get(id);
  const shapeKey = shape?.join(" × ");
  const visual = useMemo(
    () => visualFor(type, shape),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, shapeKey]
  );
  // Activations follow a moment later. Until then the last picture would be
  // stretched into the new frame, so it waits.
  const result = activations.get(id);
  const tensor = result?.shape.join(" × ") === shapeKey ? result : undefined;

  // A layer that is only waiting for a connection is not wrong yet.
  const isLoose = loose.has(id);
  const error = data.hasShapeError && !isLoose ? data.shapeErrorMessage : undefined;
  const isBlocked = error?.startsWith("Could not determine");
  const repeats = Number(params.multiplier) || 1;
  // The shape is already on its own line.
  const details = getParameterDisplayValues(type, params).filter((text) => !text.startsWith("shape"));

  return (
    <div style={{ width: layerSize(type, shape).width }}>
      <div className="relative w-fit">
        {type !== "Input" && <Handle type="target" position={Position.Left} className="port" />}
        {shape && result ? (
          <ActivationPicture visual={visual} tensor={tensor} />
        ) : (
          <div
            className={cn(
              "grid place-items-center border border-dashed border-rule px-3 text-center text-xs text-ink-muted",
              error && !isBlocked && "border-danger text-danger"
            )}
            style={{ width: visual.width, height: visual.height }}
          >
            {error && !isBlocked ? (
              <Icon name="triangle-alert" className="size-5" />
            ) : isLoose ? (
              "Not connected"
            ) : isBlocked ? (
              "Waiting for the layer before"
            ) : shape ? (
              "Too large to draw"
            ) : null}
          </div>
        )}
        {selected && (
          <span aria-hidden className="pointer-events-none absolute -inset-2 rounded-sm border border-brand" />
        )}
        {type !== "Output" && <Handle type="source" position={Position.Right} className="port" />}
      </div>

      {/* Takes no height, so layers line up by the middle of their pictures. */}
      <div className="h-0">
        <div className="pt-3.5">
          <p className="whitespace-nowrap text-[15px] font-medium leading-5 text-ink">
            {type}
            {repeats > 1 && <span className="ml-1.5 text-brand">×{repeats}</span>}
          </p>
          {shapeKey && <p className="whitespace-nowrap font-mono text-xs leading-[18px] text-ink-2">{shapeKey}</p>}
          {error && !isBlocked ? (
            <p className="w-[190px] text-xs leading-[17px] text-danger">{error}</p>
          ) : (
            <p className="max-w-[180px] font-mono text-xs leading-[17px] text-ink-muted">
              {details.join(", ")}
              {visual.hidden > 0 && `${details.length > 0 ? ", " : ""}${visual.columns * visual.rows} drawn`}
            </p>
          )}
          {type === "Input" && shape && showsDigit(params, shape) && (
            <div className="-ml-1 mt-1">
              <DigitPicker />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
