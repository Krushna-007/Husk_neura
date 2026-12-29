// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Draw a digit, or take a real one from the test set. */
import { useEffect, useRef, type PointerEvent } from "react";

import { cn } from "@/lib/utils";
import { Button } from "../../components/ui/button";
import { Icon } from "../../components/ui/icon";
import { EXAMPLES, fitDigit, percent, type Reading, type Sample } from "./network";
import { PixelSheet } from "./PixelSheet";

interface DrawPadProps {
  reading: Reading;
  sample: Sample | null;
  onDraw: (pixels: Float32Array) => void;
  onSample: (sample: Sample) => void;
}

const SIZE = 140;
const PEN = 12;

export function DrawPad({ reading, sample, onDraw, onSample }: DrawPadProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef(0);
  const isEmpty = !sample && reading.input.data.every((value) => value === 0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // A sample takes the place of whatever was drawn.
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context || !sample) return;
    context.clearRect(0, 0, SIZE, SIZE);
    sample.pixels.forEach((value, i) => {
      context.fillStyle = `rgb(236 234 228 / ${value})`;
      context.fillRect((i % 28) * 5, Math.floor(i / 28) * 5, 5, 5);
    });
  }, [sample]);

  const readPad = () => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const { data } = context.getImageData(0, 0, SIZE, SIZE);
    onDraw(fitDigit(Float32Array.from({ length: SIZE * SIZE }, (_, i) => data[i * 4 + 3] / 255), SIZE));
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = ref.current?.getContext("2d");
    if (!context || !last.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const next = {
      x: ((event.clientX - box.left) / box.width) * SIZE,
      y: ((event.clientY - box.top) / box.height) * SIZE,
    };
    context.strokeStyle = "#eceae4";
    context.lineWidth = PEN;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(last.current.x < 0 ? next.x : last.current.x, last.current.y < 0 ? next.y : last.current.y);
    context.lineTo(next.x, next.y);
    context.stroke();
    last.current = next;
    // However fast the pen moves, the network runs once for each frame.
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(readPad);
  };

  const clear = () => {
    ref.current?.getContext("2d")?.clearRect(0, 0, SIZE, SIZE);
    onDraw(new Float32Array(784));
  };

  return (
    <section aria-label="Your digit" className="flex items-center gap-5 bg-chrome p-4 max-sm:gap-3 max-sm:p-3">
      <div className="relative shrink-0">
        <canvas
          ref={ref}
          role="img"
          aria-label="Drawing pad. Draw a digit with the pointer, or choose one of the samples."
          width={SIZE}
          height={SIZE}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            // Drawing over a sample starts a clean page.
            if (sample) ref.current?.getContext("2d")?.clearRect(0, 0, SIZE, SIZE);
            last.current = { x: -1, y: -1 };
            draw(event);
          }}
          onPointerMove={draw}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
          className="block size-[132px] cursor-crosshair touch-none rounded-md bg-sunken outline outline-1 outline-rule max-sm:size-[104px]"
        />
        {isEmpty && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-[13px] text-ink-muted">Draw a digit</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p role="status" className="text-[15px] leading-6">
          {isEmpty ? (
            <span className="text-ink-muted">The pad is empty</span>
          ) : (
            <>
              Reads as <span className="text-brand">{reading.guess}</span>
              <span className="text-ink-muted">, {percent(reading.confidence)}</span>
              {sample && sample.label !== reading.guess && <span className="text-danger">, but it is {sample.label}</span>}
            </>
          )}
        </p>
        <p className="mt-2 text-[13px] leading-5 text-ink-muted max-sm:hidden">Or take one that a person wrote</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              aria-label={`Use a handwritten ${example.label}`}
              aria-pressed={example === sample}
              onClick={() => onSample(example)}
              className={cn("press overflow-hidden rounded", example === sample ? "outline outline-2 outline-brand" : "opacity-75 hover:opacity-100")}
            >
              <PixelSheet tensor={{ shape: [28, 28, 1], data: example.pixels }} scale={32 / 28} />
            </button>
          ))}
        </div>
      </div>
      <Button variant="secondary" size="sm" disabled={isEmpty} onClick={clear} className="self-start max-sm:size-9 max-sm:p-0">
        <Icon name="rotate-ccw" />
        <span className="max-sm:sr-only">Clear</span>
      </Button>
    </section>
  );
}
