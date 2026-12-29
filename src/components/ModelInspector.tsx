// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * What the network costs. The total splits into the layers that make it up;
 * pointing at a part shows that layer instead.
 *
 * A layer whose parameter count is not modelled says so instead of showing
 * zero, and the total says it is incomplete.
 */
import { useState } from "react";

import { cn } from "@/lib/utils";
import { kindStyle } from "../lib/categories";
import { formatBytes, formatCount, type LayerMetrics } from "../lib/model-metrics";
import { useGraphActions } from "../lib/use-graph-actions";
import { LayerGlyph } from "./LayerGlyph";
import { useNetwork } from "./NetworkContext";

export function ModelInspector() {
  const { metrics, status } = useNetwork();
  const { focusLayer } = useGraphActions();
  const [activeId, setActiveId] = useState<string | null>(null);

  if (!metrics || metrics.layers.length === 0) {
    return (
      <div className="grid h-full place-items-center px-10 text-center">
        <div>
          <p className="font-display text-lg">Nothing to measure yet</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {status.phase === "error"
              ? status.detail
              : "Add layers to see their parameters, memory and shapes."}
          </p>
        </div>
      </div>
    );
  }

  const { layers, totalParams, totalIsComplete, unmodelledTypes, unresolvedCount } = metrics;
  const active = layers.find(({ id }) => id === activeId);
  const parts = layers.filter(({ params }) => params);
  const share = active?.params && totalParams > 0 ? (active.params / totalParams) * 100 : 0;
  const hover = (layer: LayerMetrics) => ({
    onMouseEnter: () => setActiveId(layer.id),
    onMouseLeave: () => setActiveId(null),
  });

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-rule-soft p-4">
        <p className="text-sm text-ink-muted">{active ? active.type : "Trainable parameters"}</p>
        <p className="mt-1 text-[32px] font-medium leading-none tracking-[-0.03em] tabular-nums">
          {active ? formatParams(active) : formatCount(totalParams)}
          {!active && !totalIsComplete && <span className="text-warn">+</span>}
        </p>
        <p className="mt-2 text-[13px] text-ink-muted">
          {active
            ? active.params
              ? `${share < 0.1 ? "Under 0.1" : share.toFixed(1)}% of the network`
              : "Holds no weights of its own"
            : `${formatBytes(metrics.weightBytes)} of weights, ${formatBytes(metrics.totalActivationBytes)} of activations per sample at float32`}
        </p>

        {parts.length > 0 && (
          <div className="mt-4 flex h-6 gap-px">
            {parts.map((layer) => (
              <button
                key={layer.id}
                type="button"
                aria-label={`${layer.type}, ${formatParams(layer)} parameters`}
                {...hover(layer)}
                onFocus={() => setActiveId(layer.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => focusLayer(layer.id)}
                className={cn(
                  "min-w-[4px] rounded-[2px] transition-opacity duration-150",
                  active && active.id !== layer.id && "opacity-35"
                )}
                style={{ ...kindStyle(layer.type), flex: `${layer.params} 1 0`, background: "var(--kind)" }}
              />
            ))}
          </div>
        )}

        {unresolvedCount > 0 && (
          <p className="mt-3 text-[13px] text-warn">
            {unresolvedCount} {unresolvedCount === 1 ? "layer is" : "layers are"} not connected, so
            not counted.
          </p>
        )}
        {unmodelledTypes.length > 0 && (
          <p className="mt-3 text-[13px] text-warn">
            Not counted: {unmodelledTypes.join(", ")}. Neura has no formula for them yet.
          </p>
        )}
      </header>

      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {layers.map((layer) => (
          <li key={layer.id}>
            <button
              type="button"
              {...hover(layer)}
              onClick={() => focusLayer(layer.id)}
              className={cn(
                "grid w-full grid-cols-[36px_1fr_auto] items-center gap-3 rounded-md px-2 py-2 text-left",
                active?.id === layer.id && "bg-raised"
              )}
            >
              <LayerGlyph type={layer.type} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium leading-tight">{layer.type}</span>
                <span className="mt-0.5 block truncate font-mono text-xs text-ink-muted">
                  {layer.shape ? layer.shape.join(" × ") : "no shape yet"}
                </span>
              </span>
              <span className="text-right">
                <span
                  className={cn(
                    "block text-sm tabular-nums",
                    layer.params === null ? "text-warn" : layer.params === 0 ? "text-ink-faint" : "text-ink"
                  )}
                >
                  {formatParams(layer)}
                </span>
                {layer.formula && layer.params !== 0 && (
                  <span title={layer.formula} className="mt-0.5 block max-w-[150px] truncate font-mono text-xs text-ink-faint">
                    {layer.formula}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatParams({ params, paramProvenance }: LayerMetrics): string {
  if (params !== null) return formatCount(params);
  return paramProvenance === "unresolved" ? "not connected" : "not modelled";
}
