// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** A short tour of the playground. Each card is about one thing people do. */
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { kindStyle } from "../lib/categories";
import { getTemplateById } from "../lib/templates";
import { keyLabel } from "../lib/use-shortcuts";
import { LayerGlyph } from "./LayerGlyph";
import { NetworkPreview } from "./NetworkPreview";
import { ShapeGlyph } from "./ShapeGlyph";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { NumberRow, PairRow } from "./ui/setting-rows";

function TryRow() {
  const [filters, setFilters] = useState(32);
  const [kernel, setKernel] = useState("(3,3)");
  return (
    <div className="w-[300px] space-y-1">
      <NumberRow label="Filters" value={filters} min={1} max={1024} log onChange={setFilters} />
      <PairRow label="Kernel size" value={kernel} onChange={setKernel} />
    </div>
  );
}

const SHAPES: [type: string, shape: number[], label: string][] = [
  ["Input", [28, 28, 1], "28×28×1"],
  ["Conv2D", [28, 28, 32], "28×28×32"],
  ["MaxPool2D", [14, 14, 32], "14×14×32"],
  ["Flatten", [6272], "6272"],
];

const STEPS: { title: string; body: string; tips: string[]; picture: () => ReactNode }[] = [
  {
    title: "Add layers",
    body: "Click a layer and it joins the end of your network, already connected. Drag it instead to choose the spot.",
    tips: [
      `Press ${keyLabel("mod+k")} to search every layer from the keyboard.`,
      "Select a layer first and the new one goes right after it.",
    ],
    picture: () => (
      <div className="flex gap-3">
        {["Input", "Conv2D", "MaxPool2D", "Flatten", "Dense", "Output"].map((type) => (
          <LayerGlyph key={type} type={type} className="size-14 rounded-lg" />
        ))}
      </div>
    ),
  },
  {
    title: "Read the shapes",
    body: "Every card draws how big the data is after that layer. More sheets mean more channels, and a bar is one long row of numbers.",
    tips: ["Red means two shapes do not fit together. The card says why."],
    picture: () => (
      <div className="flex items-end gap-9">
        {SHAPES.map(([type, shape, label]) => (
          <div key={label} style={kindStyle(type)} className="flex flex-col items-center gap-3">
            <ShapeGlyph shape={shape} scale={1.35} />
            <span className="font-mono text-xs text-ink-muted">{label}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: "Change anything",
    body: "Select a layer for its settings. Drag a row to change it, or click it and type an exact value. Give a layer a name and the code uses it.",
    tips: ["Turn a layer off with the eye to see the network without it.", "Select nothing to set the optimizer, loss and epochs."],
    picture: TryRow,
  },
  {
    title: "Connect and rearrange",
    body: "Drag from the dot under one layer to the dot above another. Point at a wire to put a layer in the middle or remove it.",
    tips: [`Press ${keyLabel("shift+t")} to tidy the layout.`, "Undo goes back through your last 50 changes."],
    picture: () => <NetworkPreview network={getTemplateById("tabular-mlp")!.network} width={430} height={100} maxScale={1.6} />,
  },
  {
    title: "Take it with you",
    body: "Copy the Keras or PyTorch code, export a file, or share a link that opens the same network for someone else.",
    tips: ["Your network is saved in this browser as you build."],
    picture: () => <NetworkPreview network={getTemplateById("image-classifier-lenet")!.network} width={430} height={100} maxScale={1.6} />,
  },
];

export function TutorialGuide({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const { title, body, tips, picture: Picture } = STEPS[index];
  const isLast = index === STEPS.length - 1;

  const close = () => {
    onClose();
    setIndex(0);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-[520px] gap-0 overflow-hidden p-0" showCloseButton={false}>
        <div className="grid h-52 place-items-center overflow-hidden border-b border-rule-soft bg-paper">
          <Picture />
        </div>
        <div className="p-6">
          <div className="min-h-[168px]">
            <DialogTitle className="text-2xl">{title}</DialogTitle>
            <DialogDescription className="mt-2 text-[15px]">{body}</DialogDescription>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-ink-2">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <div role="group" aria-label="Tour steps" className="mr-auto flex">
              {STEPS.map((step, i) => (
                <button
                  key={step.title}
                  type="button"
                  aria-label={step.title}
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => setIndex(i)}
                  className="group/dot grid h-8 place-items-center px-1"
                >
                  <span
                    className={cn(
                      "h-1.5 rounded-pill transition-[width,background-color] duration-200 ease-out-soft",
                      i === index ? "w-5 bg-ink" : "w-1.5 bg-rule group-hover/dot:bg-ink-faint"
                    )}
                  />
                </button>
              ))}
            </div>
            <Button variant="ghost" onClick={index === 0 ? close : () => setIndex(index - 1)}>
              {index === 0 ? "Skip tour" : "Back"}
            </Button>
            <Button onClick={isLast ? close : () => setIndex(index + 1)}>{isLast ? "Start building" : "Next"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
