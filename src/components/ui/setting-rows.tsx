// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Settings where the whole row is the control. A number row fills as it is
 * dragged and takes an exact value when clicked. All rows share one shape, so
 * a list of them reads as one table.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

const ROW = "relative flex h-9 w-full items-center gap-3 rounded-sm bg-sunken px-3 text-[13px]";
const FIELD =
  "w-full min-w-0 bg-transparent text-right font-mono text-[13px] text-ink outline-none placeholder:text-ink-faint";

/** Text that is saved when it is finished, not while half of it is typed. */
function useDraft(value: string, commit: (text: string) => void) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  return {
    value: draft,
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onBlur: () => {
      if (draft !== value) commit(draft);
      setDraft(value);
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") event.currentTarget.blur();
      if (event.key === "Escape") setDraft(value);
    },
  };
}

/* ------------------------------------------------------------------- numbers */

interface NumberRowProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  /** Whole numbers when left out. */
  digits?: number;
  /** Sizes such as 32 or 512 matter by how many times they double. */
  log?: boolean;
  format?: (value: number) => string;
  onChange: (value: number, isPreview?: boolean) => void;
}

/** Two figures that count: 0.00123 becomes 0.0012, and 517 becomes 512. */
function rounded(value: number, digits: number, log: boolean): number {
  if (!log) return Number(value.toFixed(digits));
  if (digits > 0) return Number(value.toPrecision(2));
  const step = 2 ** Math.max(0, Math.floor(Math.log2(value)) - 4);
  return Math.round(value / step) * step;
}

const DRAG_FROM = 4;

export function NumberRow({ label, hint, value, min, max, digits = 0, log = false, format, onChange }: NumberRowProps) {
  const [isTyping, setIsTyping] = useState(false);
  const drag = useRef<{ x: number; share: number; width: number; moved: boolean } | null>(null);
  const latest = useRef(value);
  latest.current = value;

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const toShare = (n: number) =>
    log ? Math.log(Math.max(n, min) / min) / Math.log(max / min) : (n - min) / (max - min);
  const fromShare = (share: number) =>
    clamp(rounded(log ? min * (max / min) ** share : min + share * (max - min), digits, log));
  const share = Math.min(1, Math.max(0, toShare(value)));

  const handleDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, share, width: event.currentTarget.clientWidth, moved: false };
  };
  const handleMove = (event: PointerEvent) => {
    const from = drag.current;
    if (!from) return;
    const moved = event.clientX - from.x;
    if (!from.moved && Math.abs(moved) < DRAG_FROM) return;
    from.moved = true;
    const next = fromShare(Math.min(1, Math.max(0, from.share + moved / from.width)));
    if (next !== latest.current) onChange(next, true);
  };
  const handleUp = () => {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    // The last preview becomes the undo step.
    if (from.moved) onChange(latest.current);
    else setIsTyping(true);
  };

  const handleKey = (event: KeyboardEvent) => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    const unit = digits > 0 ? 10 ** -Math.min(digits, 2) : 1;
    if (direction && log && digits > 0) onChange(clamp(Number((value * 1.25 ** direction).toPrecision(2))));
    else if (direction) onChange(clamp(Number((value + direction * unit * (event.shiftKey ? 10 : 1)).toFixed(digits))));
    else if (event.key === "Home") onChange(min);
    else if (event.key === "End") onChange(max);
    else if (event.key === "Enter") setIsTyping(true);
    else return;
    event.preventDefault();
  };

  if (isTyping) {
    return (
      <NumberEntry
        label={label}
        value={value}
        onDone={(next) => {
          setIsTyping(false);
          if (next !== null && clamp(next) !== value) onChange(clamp(digits > 0 ? next : Math.round(next)));
        }}
      />
    );
  }
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format?.(value)}
      title={hint ?? "Drag to change, click to type"}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={handleKey}
      className={cn(ROW, "group/row cursor-ew-resize touch-none select-none overflow-hidden")}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 border-r-2 border-brand bg-brand-wash group-hover/row:bg-brand-edge/45"
        style={{ width: `${share * 100}%` }}
      />
      <span className="relative text-ink-2">{label}</span>
      <span className="relative ml-auto font-mono text-ink">{format ? format(value) : value}</span>
    </div>
  );
}

function NumberEntry({ label, value, onDone }: { label: string; value: number; onDone: (value: number | null) => void }) {
  const [text, setText] = useState(String(value));
  const isCancelled = useRef(false);
  const number = Number(text);
  const isValid = text.trim() !== "" && Number.isFinite(number);
  return (
    <label className={cn(ROW, "outline outline-2 outline-brand")}>
      <span className="shrink-0 text-ink-2">{label}</span>
      <input
        autoFocus
        inputMode="decimal"
        value={text}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => onDone(isValid && !isCancelled.current ? number : null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") isCancelled.current = true;
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }}
        className={cn(FIELD, "outline-none")}
      />
    </label>
  );
}

/* --------------------------------------------------------------------- pairs */

/** Two whole numbers, such as a 3 × 3 kernel. Written as "(3,3)". */
export function PairRow({ label, hint, value, isOptional, onChange }: {
  label: string;
  hint?: string;
  value: string;
  isOptional?: boolean;
  onChange: (value: string) => void;
}) {
  const parts = value.match(/\d+/g) ?? [];
  const [first = "", second = first] = parts;
  const commit = (index: 0 | 1, text: string) => {
    if (text.trim() === "" && isOptional) return onChange("");
    const number = Math.round(Number(text));
    if (!Number.isFinite(number) || number < 1) return;
    // The first number sets both until they are told apart.
    const [a, b] = index === 0 ? [number, first === second ? number : second] : [first || number, number];
    onChange(`(${a},${b})`);
  };
  return (
    <div className={ROW} title={hint}>
      <span className="shrink-0 text-ink-2">{label}</span>
      <span className="ml-auto flex items-center gap-1">
        <PairPart label={`${label}, first`} value={first} onCommit={(text) => commit(0, text)} />
        <span aria-hidden className="text-ink-faint">×</span>
        <PairPart label={`${label}, second`} value={second} onCommit={(text) => commit(1, text)} />
      </span>
    </div>
  );
}

function PairPart({ label, value, onCommit }: { label: string; value: string; onCommit: (text: string) => void }) {
  const draft = useDraft(value, onCommit);
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      placeholder="auto"
      {...draft}
      onFocus={(event) => event.target.select()}
      className="h-6 w-11 rounded bg-raised text-center font-mono text-[13px] text-ink outline-none placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-brand"
    />
  );
}

/* -------------------------------------------------------------------- choices */

export function ChoiceRow({ label, hint, value, options, onChange }: {
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={label} title={hint} className="gap-3 text-[13px] hover:bg-sunken">
        <span className="shrink-0 text-ink-2">{label}</span>
        <span className="ml-auto min-w-0 truncate text-ink">
          <SelectValue placeholder="Choose one" />
        </span>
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

export function SwitchRow({ label, hint, value, onChange }: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={value} title={hint} onClick={() => onChange(!value)} className={cn(ROW, "text-left")}>
      <span className="text-ink-2">{label}</span>
      <span aria-hidden className={cn("ml-auto flex h-5 w-9 items-center rounded-pill p-0.5 transition-colors duration-150", value ? "bg-brand" : "bg-rule")}>
        <span className={cn("size-4 rounded-pill transition-transform duration-150 ease-out-soft", value ? "translate-x-4 bg-on-brand" : "bg-ink-muted")} />
      </span>
    </button>
  );
}

export function TextRow({ label, hint, value, onChange }: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const draft = useDraft(value, onChange);
  return (
    <label className={cn(ROW, "focus-within:outline focus-within:outline-2 focus-within:outline-brand")} title={hint}>
      <span className="shrink-0 text-ink-2">{label}</span>
      <input type="text" {...draft} className={cn(FIELD, "!outline-none")} />
    </label>
  );
}

export function RowGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h3 className="mb-2 text-[13px] text-ink-muted">{title}</h3>}
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
}

export function RowNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 px-1 text-xs leading-[17px] text-ink-muted">
      <Icon name="circle-question-mark" className="mt-px size-3.5 text-ink-faint" />
      <span>{children}</span>
    </p>
  );
}
