// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Everything one layer can do: its name, its settings, and whether it is on. */
import { useEffect, useState } from "react";
import type { Node } from "@xyflow/react";

import { categoryOf, kindStyle } from "../lib/categories";
import { toPythonName, type LayerData } from "../lib/dag-parser";
import { blurbOf, shapeText } from "../lib/layer-display";
import {
  getDefaultParams,
  getLayerFormSpec,
  getParameterInfo,
  type LayerFormField,
  type LayerParamValue,
} from "../lib/layers/parameters";
import { formatCount } from "../lib/model-metrics";
import { useGraphActions } from "../lib/use-graph-actions";
import { keyLabel } from "../lib/use-shortcuts";
import { LayerGlyph } from "./LayerGlyph";
import { useNetwork } from "./NetworkContext";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";
import { ChoiceRow, NumberRow, PairRow, RowGroup, SwitchRow, TextRow } from "./ui/setting-rows";

type Params = Record<string, LayerParamValue>;

/** Clearer than the names Keras gives them. */
const LABELS: Record<string, string> = {
  multiplier: "Repeat this layer",
  strides: "Strides",
  use_bias: "Bias",
  numClasses: "Classes",
};

/** "Kernel Size" becomes "Kernel size". Names in capitals stay. */
const sentence = (label: string) => label.replace(/ [A-Z](?=[a-z])/g, (start) => start.toLowerCase());

/** Settings that are about how it learns rather than what it is. */
const FINE_TUNING = new Set([
  "multiplier", "use_bias", "recurrent_activation", "return_state", "recurrent_dropout",
  "reset_after", "momentum", "epsilon", "center", "scale", "axis", "mask_zero",
]);

export function LayerSettings({ node }: { node: Node }) {
  const actions = useGraphActions();
  const { shapes, inputs, metrics } = useNetwork();
  const { type, params: saved, name, off = false } = node.data as LayerData;
  const params = { ...getDefaultParams(type), ...saved } as Params;
  const fields = getLayerFormSpec(type).filter((field) => !field.show || field.show(params));
  const main = fields.filter(({ key }) => !FINE_TUNING.has(key));
  const fine = fields.filter(({ key }) => FINE_TUNING.has(key));
  const canTurnOff = type !== "Input" && type !== "Output";

  const measured = metrics?.layers.find(({ id }) => id === node.id);
  const arriving = inputs.get(node.id) ?? [];
  const shape = shapes.get(node.id);

  const renderField = (field: LayerFormField) => (
    <Field
      key={field.key}
      layerType={type}
      field={field}
      value={params[field.key] ?? field.default ?? ""}
      onChange={(value, isPreview) =>
        actions.patch(node.id, { params: { ...params, [field.key]: value } }, isPreview)
      }
    />
  );

  return (
    <section aria-label={`${type} settings`} style={kindStyle(type)}>
      <header className="flex items-start gap-3 px-4 pt-4">
        <LayerGlyph type={type} className="size-10" />
        <div className="min-w-0 flex-1">
          <NameField node={node} />
          <p className="px-1.5 text-xs leading-[17px] text-ink-muted">
            {name ? `${type}, ${categoryOf(type).name.toLowerCase()}` : categoryOf(type).name}
          </p>
        </div>
        <div className="-mr-1.5 flex shrink-0">
          {canTurnOff && (
            <Button
              variant="ghost"
              size="icon"
              aria-pressed={off}
              aria-label={off ? "Turn layer on" : "Turn layer off"}
              title={off ? "Turn on" : "Turn off, so data passes it by"}
              onClick={() => actions.patch(node.id, { off: !off })}
            >
              <Icon name={off ? "eye-off" : "eye"} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Duplicate layer"
            title={`Duplicate (${keyLabel("mod+d")})`}
            onClick={() => actions.duplicate([node.id])}
          >
            <Icon name="copy" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete layer"
            title="Delete"
            className="hover:text-danger"
            onClick={() => actions.remove([node.id])}
          >
            <Icon name="trash-2" />
          </Button>
        </div>
      </header>

      <div className="space-y-4 p-4 pt-3">
        <p className="text-[13px] leading-5 text-ink-2">{blurbOf(type)}.</p>
        {off && (
          <p className="rounded-sm bg-brand-wash px-3 py-2 text-[13px] leading-5 text-ink-2">
            Turned off. Data passes it by, and it is left out of the code.
          </p>
        )}
        {main.length > 0 && <RowGroup>{main.map(renderField)}</RowGroup>}
        {fine.length > 0 && <RowGroup title="Fine-tuning">{fine.map(renderField)}</RowGroup>}

        {shape && !off && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-rule-soft pt-3 text-xs leading-[18px]">
            {arriving.length > 0 && (
              <>
                <dt className="text-ink-muted">In</dt>
                <dd className="text-right font-mono text-ink-2">{arriving.map(shapeText).join(" and ")}</dd>
              </>
            )}
            <dt className="text-ink-muted">Out</dt>
            <dd className="kind-ink text-right font-mono">{shapeText(shape)}</dd>
            {measured?.params ? (
              <>
                <dt className="text-ink-muted">Parameters</dt>
                <dd className="text-right font-mono text-ink-2">
                  {formatCount(measured.params)}
                  {measured.formula && <span className="block text-ink-muted">{measured.formula}</span>}
                </dd>
              </>
            ) : null}
          </dl>
        )}
      </div>
    </section>
  );
}

/** The title is the field: type a name and the code uses it. */
function NameField({ node }: { node: Node }) {
  const actions = useGraphActions();
  const { type, name = "" } = node.data as LayerData;
  const [draft, setDraft] = useState(name);
  useEffect(() => {
    setDraft(name);
  }, [name]);

  const save = () => {
    if (draft.trim() !== name) actions.patch(node.id, { name: draft.trim() || undefined });
  };
  const python = toPythonName(draft);
  return (
    <input
      aria-label="Layer name"
      placeholder={type}
      value={draft}
      maxLength={40}
      title={draft ? (python ? `In code: ${python}` : "Use at least one letter or number") : "Name this layer"}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setDraft(name);
      }}
      className="h-6 w-full min-w-0 rounded bg-transparent px-1.5 text-[15px] font-medium text-ink outline-none placeholder:text-ink hover:bg-raised focus-visible:bg-sunken focus-visible:outline-2 focus-visible:outline-brand"
    />
  );
}

/** Whole numbers written as "(3,3)", or left empty where that is allowed. */
const isPair = (key: string, type: string) =>
  key === "pool_size" || (key === "strides" && type === "text") || (key === "kernel_size" && type === "text");

function Field({ layerType, field, value, onChange }: {
  layerType: string;
  field: LayerFormField;
  value: LayerParamValue;
  onChange: (value: LayerParamValue, isPreview?: boolean) => void;
}) {
  const { key, type, options = [] } = field;
  const label = LABELS[key] ?? sentence(field.label.replace(/ \(optional\)$/, ""));
  const common = { label, hint: getParameterInfo(layerType, key)?.description };

  if (type === "boolean") return <SwitchRow {...common} value={value === true} onChange={onChange} />;
  if (type === "select") {
    // Saved as the words "true" and "false", and still a switch to people.
    const isSwitch = options.length === 2 && options.every((option) => /^(true|false)$/.test(option.value));
    return isSwitch ? (
      <SwitchRow {...common} value={value === "true"} onChange={(next) => onChange(String(next))} />
    ) : (
      <ChoiceRow {...common} value={String(value)} options={options} onChange={onChange} />
    );
  }
  if (type === "number") {
    const min = field.min ?? field.validation?.min ?? 0;
    const max = field.max ?? field.validation?.max ?? 100;
    const isFraction = max <= 1 || min % 1 !== 0;
    const isTiny = min > 0 && min < 0.001;
    return (
      <NumberRow
        {...common}
        value={Number(value)}
        min={min}
        max={max}
        digits={isTiny ? 6 : isFraction ? 3 : 0}
        log={isTiny || (min >= 1 && max > 100)}
        onChange={onChange}
      />
    );
  }
  if (isPair(key, type)) {
    return <PairRow {...common} value={String(value)} isOptional={field.default === ""} onChange={onChange} />;
  }
  return <TextRow {...common} value={String(value)} onChange={onChange} />;
}
