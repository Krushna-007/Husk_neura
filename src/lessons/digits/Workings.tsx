// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The sum behind the current step, with the real numbers at the chosen spot. */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Button } from "../../components/ui/button";
import { Icon } from "../../components/ui/icon";
import { MISTAKES, percent, softmax, WEIGHTS, type Reading, type Sample } from "./network";
import { cssColour, inkOn, peakOf } from "./picture";
import { PixelSheet } from "./PixelSheet";
import { shareOfMaps, votesOf, type Pick } from "./Stage";

interface WorkingsProps {
  step: number;
  reading: Reading;
  pick: Pick;
  onPick: (change: Partial<Pick>) => void;
  sample: Sample | null;
  onSample: (sample: Sample) => void;
}

export function Workings(props: WorkingsProps) {
  const View = VIEWS[props.step - 1];
  return (
    <div className="rounded-lg bg-raised p-4">
      <View {...props} />
    </div>
  );
}

const VIEWS = [Pixels, Filter, Relu, Pooling, Combining, Flattening, Neuron, Shares, Mistakes];

/* ------------------------------------------------------------------- parts */

const short = (value: number) => (Math.abs(value) < 0.005 ? "0" : value.toFixed(Math.abs(value) >= 10 ? 1 : 2));

/** Numbers in coloured cells. */
function Numbers({ values, columns, peak = 1, cell = 28, marked, label }: {
  values: number[];
  columns: number;
  peak?: number;
  cell?: number;
  marked?: number;
  label: string;
}) {
  return (
    <div role="img" aria-label={`${label}: ${values.map(short).join(", ")}`} className="grid w-max gap-px" style={{ gridTemplateColumns: `repeat(${columns}, ${cell}px)` }}>
      {values.map((value, i) => (
        <span
          key={i}
          className={cn("grid place-items-center font-mono", cell > 32 ? "text-[13px]" : "text-[10px]", i === marked && "z-10 outline outline-2 outline-brand")}
          style={{ height: cell, background: cssColour(value / peak), color: inkOn(value / peak) }}
        >
          {short(value).replace("0.", ".")}
        </span>
      ))}
    </div>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="mb-1.5 text-xs leading-[17px] text-ink-muted">{children}</p>;
}

function Result({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[13px] leading-5 text-ink-2 [&_b]:font-mono [&_b]:font-normal [&_b]:text-ink">{children}</p>;
}

const pixelAt = ({ data }: Reading["input"], x: number, y: number) =>
  x < 0 || y < 0 || x > 27 || y > 27 ? 0 : data[y * 28 + x];
/** The square of pixels around a spot. */
const around = (reading: Reading, { x, y }: Pick, size: number) =>
  Array.from({ length: size * size }, (_, i) =>
    pixelAt(reading.input, x + (i % size) - (size - 1) / 2, y + Math.floor(i / size) - (size - 1) / 2)
  );

/** Bars that go left when negative and right when positive. */
function Bars({ values, name, format = short }: { values: number[]; name: (i: number) => string; format?: (value: number) => string }) {
  const peak = peakOf(values);
  return (
    <ul className="space-y-0.5">
      {values.map((value, i) => (
        <li key={i} className="flex h-5 items-center gap-2 text-xs">
          <span className="w-11 shrink-0 text-ink-muted">{name(i)}</span>
          <span className="relative h-3 flex-1">
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-rule" />
            <span
              aria-hidden
              className="absolute inset-y-0"
              style={{
                [value < 0 ? "right" : "left"]: "50%",
                width: `${(Math.abs(value) / peak) * 50}%`,
                background: cssColour(Math.sign(value) * (0.35 + (Math.abs(value) / peak) * 0.35)),
              }}
            />
          </span>
          <span className="w-10 shrink-0 text-right font-mono text-ink-2">{format(value)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------- steps */

function Pixels({ reading, pick }: WorkingsProps) {
  const value = pixelAt(reading.input, pick.x, pick.y);
  return (
    <>
      <Caption>Around row {pick.y + 1}, column {pick.x + 1}</Caption>
      <Numbers label="Pixels" values={around(reading, pick, 7)} columns={7} cell={42} marked={24} />
      <Result>
        The marked pixel is <b>{short(value)}</b>, {value < 0.05 ? "empty paper" : value > 0.9 ? "full ink" : "the soft edge of a stroke"}.
      </Result>
    </>
  );
}

function Filter({ reading, pick, onPick }: WorkingsProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const spot = useRef(pick);
  spot.current = pick;

  // Slides over every second pixel, row by row, once.
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      const { x, y } = spot.current;
      if (x < 26) onPick({ x: x + 2 });
      else if (y < 26) onPick({ x: 0, y: y + 2 });
      else setIsPlaying(false);
    }, 60);
    return () => clearInterval(timer);
  }, [isPlaying, onPick]);

  const play = () => {
    if (!isPlaying) onPick({ x: 0, y: 0 });
    setIsPlaying(!isPlaying);
  };

  const { kernel, bias } = WEIGHTS.conv1;
  const weights = Array.from({ length: 25 }, (_, i) => kernel.data[i * 8 + pick.first]);
  const patch = around(reading, pick, 5);
  const sum = patch.reduce((total, value, i) => total + value * weights[i], 0);
  const result = reading.conv1.data[(pick.y * 28 + pick.x) * 8 + pick.first];
  return (
    <>
      <div className="mb-3 flex items-center gap-1">
        <div role="radiogroup" aria-label="Filter" className="flex flex-1 gap-1.5">
          {Array.from({ length: 8 }, (_, f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={f === pick.first}
              aria-label={`Filter ${f + 1}`}
              onClick={() => onPick({ first: f })}
              className={cn("p-px", f === pick.first ? "outline outline-2 outline-brand" : "opacity-70 hover:opacity-100")}
            >
              <PixelSheet scale={5} tensor={filterPicture(f)} />
            </button>
          ))}
        </div>
        <Button variant="secondary" size="icon" onClick={play} aria-label={isPlaying ? "Pause" : "Slide the filter"} title={isPlaying ? "Pause" : "Slide the filter"}>
          <Icon name={isPlaying ? "pause" : "play"} />
        </Button>
      </div>
      <div className="flex items-end justify-between">
        <div>
          <Caption>Picture</Caption>
          <Numbers label="Picture" values={patch} columns={5} />
        </div>
        <span aria-hidden className="pb-16 text-ink-muted">×</span>
        <div>
          <Caption>Filter {pick.first + 1}</Caption>
          <Numbers label="Filter" values={weights} columns={5} peak={peakOf(weights)} />
        </div>
      </div>
      <Result>
        All 25 products add up to <b>{short(sum)}</b>. With the bias of <b>{short(bias.data[pick.first])}</b> that gives <b>{short(result)}</b>
        {result > 0.5 ? ", a match." : result < -0.5 ? ", the opposite of the pattern." : ", not much of a match."}
      </Result>
    </>
  );
}

const pictures = new Map<number, Reading["input"]>();
/** The weights of one filter as a picture. Made once. */
function filterPicture(filter: number) {
  if (!pictures.has(filter)) {
    const { data } = WEIGHTS.conv1.kernel;
    pictures.set(filter, { shape: [5, 5, 1], data: Float32Array.from({ length: 25 }, (_, i) => data[i * 8 + filter]) });
  }
  return pictures.get(filter)!;
}

function Relu({ reading, pick }: WorkingsProps) {
  const at = (pick.y * 28 + pick.x) * 8 + pick.first;
  const before = reading.conv1.data[at];
  const after = reading.relu1.data[at];
  const peak = peakOf(reading.conv1.data);
  // The curve runs from -peak to peak, on a drawing of 200 by 90.
  const x = 100 + (before / peak) * 96;
  const y = 82 - (after / peak) * 74;
  const zeroed = reading.conv1.data.reduce((count, value) => count + Number(value < 0), 0) / reading.conv1.data.length;
  return (
    <>
      <div className="flex items-center gap-5">
        <Numbers label="Before" values={[before]} columns={1} cell={56} peak={peak} />
        <svg viewBox="0 0 200 90" className="min-w-0 flex-1" role="img" aria-label="ReLU: flat at zero, then rising in a straight line">
          <path d="M4 82H196M100 4V86" stroke="var(--color-rule)" />
          <path d="M4 82H100L196 8" fill="none" stroke="var(--color-ink-2)" strokeWidth="2" />
          <circle cx={x} cy={y} r="5" fill="var(--color-accent)" />
        </svg>
        <Numbers label="After" values={[after]} columns={1} cell={56} peak={peak} />
      </div>
      <Result>
        <b>{short(before)}</b> {before < 0 ? "is below zero, so it becomes" : "is not negative, so it stays"} <b>{short(after)}</b>. For this digit, {Math.round(zeroed * 100)}% of all
        values in the 8 maps are turned to 0.
      </Result>
    </>
  );
}

function Pooling({ reading, pick }: WorkingsProps) {
  const [x, y] = [pick.x >> 1, pick.y >> 1];
  const block = [0, 1, 2, 3].map((i) => reading.relu1.data[((y * 2 + (i >> 1)) * 28 + x * 2 + (i % 2)) * 8 + pick.first]);
  const kept = Math.max(...block);
  const peak = peakOf(reading.relu1.data);
  return (
    <>
      <div className="flex items-center gap-5">
        <Numbers label="Block" values={block} columns={2} cell={52} peak={peak} marked={kept > 0 ? block.indexOf(kept) : undefined} />
        <Icon name="arrow-right" className="text-ink-muted" />
        <Numbers label="Kept" values={[kept]} columns={1} cell={52} peak={peak} />
      </div>
      <Result>
        {kept > 0 ? <>The largest is <b>{short(kept)}</b>. The other three are dropped.</> : "All four are 0, so 0 is kept. Point at a brighter place."}
      </Result>
    </>
  );
}

function Combining({ reading, pick }: WorkingsProps) {
  const shares = shareOfMaps(reading, pick.second);
  const best = shares.indexOf(Math.max(...shares));
  return (
    <>
      <Caption>Map {pick.second + 1} of 16 is built from</Caption>
      <Bars values={shares} name={(i) => `Map ${i + 1}`} />
      <Result>
        {shares[best] > 0 ? <>Earlier map {best + 1} speaks for it most.</> : <>Every earlier map speaks against it, so it stays dark.</>} Warm adds, cold takes away.
      </Result>
    </>
  );
}

function Flattening({ reading, pick }: WorkingsProps) {
  const [x, y] = [pick.x >> 2, pick.y >> 2];
  const place = (y * 7 + x) * 16 + pick.second;
  return (
    <>
      <Caption>Its neighbours in the row</Caption>
      <Numbers
        label="Row"
        values={Array.from({ length: 7 }, (_, i) => reading.flat.data[place + i - 3] ?? 0)}
        columns={7}
        cell={42}
        peak={peakOf(reading.flat.data)}
        marked={3}
      />
      <Result>
        Map <b>{pick.second + 1}</b>, row <b>{y + 1}</b>, column <b>{x + 1}</b> becomes number <b>{place + 1}</b> of 784. Its neighbours are the same place in the other maps.
      </Result>
    </>
  );
}

function Neuron({ reading, pick }: WorkingsProps) {
  const votes = votesOf(reading, pick.neuron);
  const strength = reading.dense1.data[pick.neuron];
  const best = votes.indexOf(Math.max(...votes));
  return strength > 0 ? (
    <>
      <Caption>What neuron {pick.neuron + 1} adds to each score</Caption>
      <Bars values={votes} name={String} />
      <Result>
        It answers with <b>{short(strength)}</b> and speaks for <b>{best}</b> most.
      </Result>
    </>
  ) : (
    <p className="text-[13px] leading-5 text-ink-2">
      Neuron {pick.neuron + 1} is silent for this digit: its sum was below zero, so ReLU made it 0. Click a brighter one.
    </p>
  );
}

function Shares({ reading }: WorkingsProps) {
  const [first, second] = Array.from(reading.scores.data, (score, digit) => ({ score, digit })).sort((a, b) => b.score - a.score);
  const shares = softmax(reading.scores).data;
  return (
    <>
      <Caption>Scores before softmax</Caption>
      <Bars values={Array.from(reading.scores.data)} name={String} format={(value) => value.toFixed(1)} />
      <Result>
        <b>{first.digit}</b> leads <b>{second.digit}</b> by <b>{short(first.score - second.score)}</b> in score. After softmax that is{" "}
        <b>{percent(shares[first.digit])}</b> against <b>{percent(shares[second.digit])}</b>.
      </Result>
    </>
  );
}

function Mistakes({ sample, onSample }: WorkingsProps) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {MISTAKES.map((mistake) => (
          <button
            key={`${mistake.label}-${mistake.guess}`}
            type="button"
            aria-pressed={mistake === sample}
            onClick={() => onSample(mistake)}
            className={cn("press rounded-md bg-sunken p-2 text-left", mistake === sample ? "outline outline-2 outline-brand" : "hover:bg-rule-soft")}
          >
            <PixelSheet tensor={{ shape: [28, 28, 1], data: mistake.pixels }} scale={3} className="mx-auto" />
            <span className="mt-1.5 block text-xs leading-[17px] text-ink-2">
              {mistake.label}, read as {mistake.guess}
            </span>
          </button>
        ))}
      </div>
      <Result>The labels are the ones MNIST gives. You may not agree with all of them.</Result>
    </>
  );
}
