/**
 * The settings of the selected layer, always in the same place. Changes apply
 * at once: moving a slider redraws the network under it.
 */
import { useEffect, useState, type KeyboardEvent } from "react";
import { useReactFlow, type Node } from "@xyflow/react";

import { useFlowStore } from "../lib/flow-store";
import { getLayerDefinition } from "../lib/layer-definitions";
import {
  getDefaultParams,
  getLayerFormSpec,
  type LayerFormField,
  type LayerParamValue,
} from "../lib/layers/parameters";
import { useGraphActions } from "../lib/use-graph-actions";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

type Params = Record<string, LayerParamValue>;

const YES_NO = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

export function LayerBar() {
  const nodes = useFlowStore((state) => state.nodes);
  const selected = nodes.filter((node) => node.selected);
  if (selected.length !== 1) return null;
  return <LayerSettings key={selected[0].id} node={selected[0]} />;
}

function LayerSettings({ node }: { node: Node }) {
  const actions = useGraphActions();
  const { deleteElements } = useReactFlow();
  const { type, params: saved } = node.data as { type: string; params?: Params };
  const params = saved ?? getDefaultParams(type);
  const fields = getLayerFormSpec(type).filter((field) => !field.show || field.show(params));

  const duplicate = () => {
    const { copyNodes, pasteNodes } = useFlowStore.getState();
    copyNodes([node.id]);
    const height = node.measured?.height ?? 0;
    pasteNodes({ x: node.position.x + 40, y: node.position.y + height + 140 });
  };

  return (
    <section
      aria-label={`${type} settings`}
      className="absolute inset-x-4 bottom-4 z-10 mx-auto flex w-fit max-w-[calc(100%-2rem)] animate-rise items-start gap-5 rounded-lg bg-raised py-3 pl-4 pr-3 shadow-lg max-sm:max-h-[45%] max-sm:flex-wrap max-sm:gap-3 max-sm:overflow-y-auto"
    >
      <div className="max-w-[132px] shrink-0 pt-0.5 max-sm:max-w-none">
        <h2 className="text-[15px] leading-5">{type}</h2>
        <p className="mt-0.5 line-clamp-2 text-xs leading-4 text-ink-muted">
          {getLayerDefinition(type)?.metadata.description}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-2">
        {fields.length === 0 && <p className="py-2 text-[13px] text-ink-muted">Nothing to set.</p>}
        {fields.map((field) => (
          <Field
            key={field.key}
            field={field}
            value={params[field.key] ?? field.default ?? ""}
            onChange={(value, isPreview) =>
              actions.setParams(node.id, { ...params, [field.key]: value }, isPreview)
            }
          />
        ))}
      </div>
      <div className="flex shrink-0 gap-0.5 max-sm:ml-auto">
        <Button variant="ghost" size="icon" aria-label={`Duplicate ${type}`} title="Duplicate" onClick={duplicate}>
          <Icon name="copy" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${type}`}
          title="Delete"
          className="hover:text-danger"
          onClick={() => void deleteElements({ nodes: [{ id: node.id }] })}
        >
          <Icon name="trash-2" />
        </Button>
      </div>
    </section>
  );
}

interface FieldProps {
  field: LayerFormField;
  value: LayerParamValue;
  onChange: (value: LayerParamValue, isPreview?: boolean) => void;
}

function Field(props: FieldProps) {
  const { key, label, type } = props.field;
  const id = `param-${key}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs leading-4 text-ink-muted">
        {label}
      </label>
      {type === "select" || type === "boolean" ? (
        <ChoiceField id={id} {...props} />
      ) : type === "number" ? (
        <NumberField id={id} {...props} />
      ) : (
        <TextField id={id} {...props} />
      )}
    </div>
  );
}

function ChoiceField({ id, field, value, onChange }: FieldProps & { id: string }) {
  const isBoolean = field.type === "boolean";
  const options = isBoolean ? YES_NO : field.options ?? [];
  return (
    <Select value={String(value)} onValueChange={(next) => onChange(isBoolean ? next === "true" : next)}>
      <SelectTrigger id={id} size="sm" className="min-w-[84px]">
        <SelectValue placeholder="Choose one" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Text that is saved when it is finished, not while half of it is typed. */
function useDraft(value: LayerParamValue, commit: (text: string) => void) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const finish = () => {
    if (draft !== String(value)) commit(draft);
  };
  return {
    value: draft,
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onBlur: finish,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter") finish();
      if (event.key === "Escape") setDraft(String(value));
    },
    reset: () => setDraft(String(value)),
  };
}

function TextField({ id, value, onChange }: FieldProps & { id: string }) {
  const { reset: _, ...draft } = useDraft(value, onChange);
  return <Input id={id} type="text" {...draft} className="h-9 w-[80px] font-mono text-[13px]" />;
}

/** Sizes such as 32 or 512 matter by how many times they double. */
const LOG_FROM = 100;
const SLIDER_STEPS = 200;
const FEW_VALUES = 20;

function NumberField({ id, field, value, onChange }: FieldProps & { id: string }) {
  const min = field.min ?? field.validation?.min ?? 0;
  const max = field.max ?? field.validation?.max;
  const isFraction = max !== undefined && max <= 1;
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min, isFraction ? n : Math.round(n)));
  const { reset, ...draft } = useDraft(value, (text) => {
    const number = Number(text);
    if (text.trim() === "" || !Number.isFinite(number)) reset();
    else if (clamp(number) === value) reset();
    else onChange(clamp(number));
  });

  // A handful of values is quicker to type than to aim at.
  const hasSlider = max !== undefined && (isFraction || max - min > FEW_VALUES);
  const isLog = max !== undefined && max > LOG_FROM && min >= 1;
  const toShare = (n: number) => {
    if (max === undefined) return 0;
    return isLog ? Math.log(n / min) / Math.log(max / min) : (n - min) / (max - min);
  };
  const fromShare = (share: number) => {
    if (max === undefined) return min;
    const number = isLog ? min * (max / min) ** share : min + share * (max - min);
    return clamp(isFraction ? Number(number.toFixed(2)) : number);
  };
  const share = Math.min(1, Math.max(0, toShare(Number(value) || min)));

  return (
    <div className="flex items-center gap-2">
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={isFraction ? 0.05 : 1}
        {...draft}
        className="h-9 w-[64px] font-mono text-[13px]"
      />
      {hasSlider && (
        <input
          type="range"
          aria-label={`${field.label} slider`}
          min={0}
          max={SLIDER_STEPS}
          value={Math.round(share * SLIDER_STEPS)}
          onChange={({ target }) => onChange(fromShare(Number(target.value) / SLIDER_STEPS), true)}
          onPointerUp={() => onChange(value)}
          onKeyUp={() => onChange(value)}
          className="slider w-[76px]"
          style={{ "--fill": `${share * 100}%` } as React.CSSProperties}
        />
      )}
    </div>
  );
}
