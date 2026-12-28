/** One layer's output, drawn from its values. */
import { memo, useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import type { Tensor } from "../lib/activations";
import { heatColor, paint, type Visual } from "../lib/activations/visual";
import { peakOf } from "../lib/activations/tensor";

interface ActivationPictureProps {
  visual: Visual;
  tensor?: Tensor | null;
  /** Size on screen. The visual's own size when left out. */
  width?: number;
  height?: number;
  className?: string;
}

export const ActivationPicture = memo(function ActivationPicture({
  visual,
  tensor,
  width = visual.width,
  height = visual.height,
  className,
}: ActivationPictureProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current && tensor) paint(ref.current, tensor, visual);
  }, [tensor, visual]);

  if (tensor && visual.kind === "bars") {
    return <Bars tensor={tensor} width={width} height={height} className={className} />;
  }
  return (
    <canvas
      ref={ref}
      aria-hidden
      width={visual.columns}
      height={visual.rows}
      className={cn("pixels", className)}
      style={{ width, height }}
    />
  );
});

/** The last layer: one bar per class, the strongest one lit. */
function Bars({
  tensor: { data },
  width,
  height,
  className,
}: {
  tensor: Tensor;
  width: number;
  height: number;
  className?: string;
}) {
  // One value has nothing to be compared with, so it is measured against 1.
  const peak = data.length === 1 ? Math.max(1, Math.abs(data[0])) : peakOf(data);
  const row = height / data.length;
  const withLabels = row >= 12;
  return (
    <div aria-hidden className={cn("flex flex-col", className)} style={{ width, height }}>
      {Array.from(data, (value, i) => {
        const share = Math.abs(value) / peak;
        return (
          <div key={i} className="flex min-h-0 flex-1 items-center gap-2">
            {withLabels && (
              <span
                className={cn(
                  "w-4 text-right font-mono text-xs leading-none",
                  share === 1 ? "text-ink" : "text-ink-muted"
                )}
              >
                {i}
              </span>
            )}
            <span
              className="h-[58%] max-h-3.5 min-w-[2px]"
              style={{ width: `${share * (withLabels ? 72 : 100)}%`, background: heatColor(0.25 + share * 0.65) }}
            />
          </div>
        );
      })}
    </div>
  );
}
