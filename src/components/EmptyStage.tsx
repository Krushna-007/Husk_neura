// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The first thing in an empty playground: start from data, or from a finished network. */
import { useCourseStore } from "../lib/course-store";
import { getAllTemplates } from "../lib/templates";
import { templateSize } from "../lib/templates/size";
import { useGraphActions } from "../lib/use-graph-actions";
import { NetworkPreview } from "./NetworkPreview";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export function EmptyStage() {
  const actions = useGraphActions();
  const isLesson = useCourseStore((state) => state.allowedLayers() !== null);

  if (isLesson) {
    return (
      <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center">
        <div>
          <p className="text-lg">Your network goes here</p>
          <p className="mt-1 text-sm text-ink-muted">Click a layer in the palette to add it.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[680px] flex-col justify-center px-6 pb-24 pt-10">
        <h1 className="font-poster text-[40px] leading-[44px]">Start a network</h1>
        <p className="mt-2 max-w-[52ch] text-[15px] leading-6 text-ink-2">
          Begin with the shape of your data, then add layers one after another. Or open a finished
          network and change it.
        </p>
        <Button className="mt-5 self-start" onClick={() => actions.addLayer("Input")}>
          <Icon name="plus" />
          Add an Input layer
        </Button>
        <ul className="mt-8 animate-rise">
          {getAllTemplates().map((template) => (
            <li key={template.id} className="border-t border-rule-soft">
              <button
                type="button"
                onClick={() => actions.addTemplate(template.id)}
                className="group/item flex w-full items-center gap-4 rounded-sm px-2 py-3 text-left hover:bg-chrome"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-5 text-ink">{template.name}</span>
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-muted">{templateSize(template)}</span>
                </span>
                <span className="max-sm:hidden">
                  <NetworkPreview network={template.network} width={330} height={46} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
