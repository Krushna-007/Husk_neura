// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** A choice between a few views, as plain words. The chosen one is lit. */
import { useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

export function Segmented<T extends string>({ label, value, options, onChange, className }: SegmentedProps<T>) {
  const ref = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = options.findIndex((option) => option.value === value);
    const next = (current + step + options.length) % options.length;
    onChange(options[next].value);
    ref.current?.querySelectorAll("button")[next].focus();
  };

  return (
    <div ref={ref} role="radiogroup" aria-label={label} onKeyDown={handleKeyDown} className={cn("flex gap-4", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-9 rounded-sm text-[13px] font-medium transition-colors duration-150",
            option.value === value ? "text-ink" : "text-ink-muted hover:text-ink-2"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
