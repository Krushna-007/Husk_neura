// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** A layer on the stage: what it is, the data it gives, and how it is set. */
import { memo } from "react";
import { Handle, Position } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { kindStyle } from "../lib/categories";
import type { LayerData } from "../lib/dag-parser";
import { cardSettings } from "../lib/layer-display";
import { CARD_WIDTH } from "../lib/layer-size";
import { formatCount } from "../lib/model-metrics";
import { LayerGlyph } from "./LayerGlyph";
import { useNetwork } from "./NetworkContext";
import { ShapeGlyph } from "./ShapeGlyph";
import { Icon } from "./ui/icon";

interface LayerNodeProps {
  id: string;
  selected?: boolean;
  data: LayerData & { hasShapeError?: boolean; shapeErrorMessage?: string };
}

/** Longer names are set smaller, so that every layer type fits. */
const LONG_NAME = 16;

const tight = (shape: number[]) => shape.join("×");

export const LayerNode = memo(function LayerNode({ id, data, selected }: LayerNodeProps) {
  const { type, params, off } = data;
  const { loose, shapes, inputs, metrics } = useNetwork();

  const shape = shapes.get(id);
  const arriving = inputs.get(id) ?? [];
  const weights = metrics?.layers.find((layer) => layer.id === id)?.params;
  const name = data.name?.trim();

  // A layer that only waits for a connection, or for the layer before, is not wrong.
  const isLoose = loose.has(id);
  const message = data.hasShapeError && !isLoose && !off ? data.shapeErrorMessage : undefined;
  const isBlocked = message?.startsWith("Could not determine");
  const error = isBlocked ? undefined : message;

  const facts = [
    name && type,
    off ? "turned off" : weights ? `${formatCount(weights)} ${name ? "params" : "parameters"}` : weights === 0 ? "no weights" : null,
  ].filter(Boolean);
  const settings = cardSettings(type, params);
  const repeats = Number(params?.multiplier) || 1;

  return (
    <article
      style={{ ...kindStyle(type), width: CARD_WIDTH }}
      className={cn(
        "rounded-lg bg-raised shadow-md",
        off && "opacity-55",
        error && "outline outline-1 outline-danger",
        selected && "outline outline-2 outline-brand"
      )}
    >
      {type !== "Input" && <Handle type="target" position={Position.Top} className="port" />}
      <div className="h-[92px] px-3 pt-3">
        <div className="flex items-start gap-2.5">
          <LayerGlyph type={type} />
          <div className="min-w-0 flex-1 pt-px">
            <h3 className={cn("truncate leading-5 text-ink", (name || type).length > LONG_NAME ? "text-[13px]" : "text-[15px]")} title={name ?? type}>
              {name || type}
              {repeats > 1 && <span className="ml-1.5 text-brand">×{repeats}</span>}
            </h3>
            <p className="truncate text-xs leading-[17px] text-ink-muted">{facts.join(", ")}</p>
          </div>
          <div className="grid h-[52px] w-[58px] shrink-0 place-items-center">
            {shape && !off && <ShapeGlyph shape={shape} scale={0.88} />}
          </div>
        </div>
        <p className="mt-0.5 truncate font-mono text-xs leading-5 text-ink-2">
          {off
            ? "Data passes it by"
            : isLoose
              ? "Not connected yet"
              : isBlocked
                ? "Waiting for the layer before"
                : shape && (
                    <>
                      {arriving.length > 1 ? `${arriving.length} inputs` : arriving[0] && tight(arriving[0])}
                      {arriving.length > 0 && <span className="px-1.5 text-ink-faint">→</span>}
                      <span className="text-ink">{tight(shape)}</span>
                    </>
                  )}
        </p>
      </div>
      {error ? (
        <p className="flex gap-2 border-t border-rule px-3 py-2 text-xs leading-[17px] text-danger">
          <Icon name="triangle-alert" className="mt-px size-3.5" />
          {error}
        </p>
      ) : (
        settings.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-3 border-t border-rule px-3 py-2">
            {settings.map(({ label, value }) => (
              <div
                key={label}
                className={cn("flex h-[22px] items-center gap-1.5 whitespace-nowrap text-xs", settings.length === 1 && "col-span-2")}
              >
                <dt className="text-ink-muted">{label}</dt>
                <dd className="text-ink-2">{value}</dd>
              </div>
            ))}
          </dl>
        )
      )}
      {type !== "Output" && <Handle type="source" position={Position.Bottom} className="port" />}
    </article>
  );
});
