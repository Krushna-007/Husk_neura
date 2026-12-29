// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The top of the home page: an object, a lens, and the nine numbers behind it. */
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { Button } from "../components/ui/button";
import { KERNELS, type Kernel } from "../lib/kernel";
import { hrefOf } from "../lib/router";
import { Lens } from "./Lens";
import { OBJECTS, pictureOf } from "./objects";

const LARGEST = 9;

export function Poster() {
  const [object, setObject] = useState(OBJECTS[0]);
  const [kernel, setKernel] = useState<Kernel>(KERNELS[0].kernel);
  const preset = KERNELS.find((one) => one.kernel.every((weight, i) => weight === kernel[i]));

  // The other pictures are small enough to have ready.
  useEffect(() => {
    const later = window.setTimeout(() => OBJECTS.slice(1).forEach(({ id }) => (new Image().src = pictureOf(id))), 2500);
    return () => window.clearTimeout(later);
  }, []);

  return (
    <section
      className="relative grid overflow-hidden text-on-poster transition-colors duration-500 lg:h-[max(640px,calc(100dvh-52px))] lg:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] lg:grid-rows-[1fr_auto]"
      style={{ background: object.ground }}
    >
      <div className="relative z-10 p-10 pb-0 max-sm:p-5 max-sm:pb-0 xl:p-14 xl:pb-0">
          <h1 className="font-poster text-[clamp(44px,6.1vw,104px)] leading-[0.92]">See what a neural network sees</h1>
          <p className="mt-6 max-w-[40ch] text-[17px] leading-[26px]">
            Build a network from layers and take the Keras or PyTorch code with you. Or step inside one
            that reads handwriting.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild variant="poster" size="lg">
              <a href={hrefOf("playground")}>Open the playground</a>
            </Button>
            <Button asChild variant="posterQuiet" size="lg">
              <a href={hrefOf("digits", 1)}>Look inside a network</a>
            </Button>
          </div>
      </div>

      <div className="relative min-h-0 max-lg:mt-8 max-lg:h-[440px] max-sm:h-[340px] lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Lens object={object} kernel={kernel} />
      </div>

      <div className="z-10 flex items-end gap-4 max-lg:px-10 max-sm:flex-col max-sm:items-start max-sm:px-5 lg:absolute lg:bottom-6 lg:right-6 lg:flex-col">
        <ul role="radiogroup" aria-label="Object under the lens" className="flex">
          {OBJECTS.map((one) => (
            <li key={one.id}>
              <button
                type="button"
                role="radio"
                aria-checked={one === object}
                aria-label={one.name}
                title={one.name}
                onClick={() => setObject(one)}
                className={cn(
                  "press relative -ml-[2px] grid size-[60px] place-items-center border-2 border-on-poster max-sm:size-14",
                  one === object ? "z-10 -translate-y-2" : "hover:-translate-y-1"
                )}
                style={{ background: one.ground }}
              >
                <img src={pictureOf(one.id)} alt="" className="max-h-[44px] max-w-[46px]" />
              </button>
            </li>
          ))}
        </ul>
        <a href={object.href} target="_blank" rel="noreferrer" className="bg-on-poster px-2 py-1 text-[13px] leading-[18px] text-ink underline-offset-4 hover:underline">
          {object.label}. {object.museum}
        </a>
      </div>

      <div className="relative z-10 p-10 max-sm:p-5 lg:pr-0 xl:p-14 xl:pr-0">
        <Filter kernel={kernel} onChange={setKernel} finds={preset?.finds} />
      </div>
    </section>
  );
}

function Filter({ kernel, finds, onChange }: { kernel: Kernel; finds?: string; onChange: (kernel: Kernel) => void }) {
  return (
    <div className="flex items-end gap-6 lg:max-xl:gap-4 max-sm:flex-col max-sm:items-start">
      <fieldset className="grid shrink-0 grid-cols-3 border-2 border-on-poster">
        <legend className="sr-only">The nine numbers of the filter</legend>
        {kernel.map((weight, i) => (
          <input
            key={i}
            type="number"
            min={-LARGEST}
            max={LARGEST}
            aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}`}
            value={Number.isNaN(weight) ? "" : weight}
            onFocus={(event) => event.target.select()}
            onChange={({ target }) => {
              const typed = target.valueAsNumber;
              onChange(kernel.map((old, at) => (at === i ? Math.max(-LARGEST, Math.min(LARGEST, typed)) : old)));
            }}
            className={cn(
              "bare-number size-[52px] lg:max-xl:size-11 rounded-none border border-on-poster text-center font-mono text-[17px] tabular-nums outline-offset-[-4px] focus-visible:outline-on-poster",
              weight > 0 ? "bg-on-poster text-ink focus-visible:outline-ink" : "bg-transparent text-on-poster"
            )}
          />
        ))}
      </fieldset>
      <div className="min-w-0">
        <div role="group" aria-label="Filters" className="flex flex-wrap gap-x-3 gap-y-1 xl:gap-x-4">
          {KERNELS.map((one) => {
            const isOn = one.finds === finds;
            return (
              <button
                key={one.name}
                type="button"
                aria-pressed={isOn}
                onClick={() => onChange(one.kernel)}
                className={cn("py-1 text-[15px] leading-5 underline-offset-[5px] lg:max-xl:text-[14px]", isOn ? "font-medium underline decoration-2" : "hover:underline")}
              >
                {one.name}
              </button>
            );
          })}
        </div>
        <p className="mt-2 min-h-[66px] max-w-[42ch] text-[15px] leading-[22px]">
          {finds ? `This filter finds ${finds}.` : "Your own filter. Nobody told the lens what to look for but you."} The lens
          slides these nine numbers over the picture. A network learns its own.
        </p>
      </div>
    </div>
  );
}
