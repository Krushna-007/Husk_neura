// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Search everything that can go on the stage, from anywhere. */
import { useMemo, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";
import { getLayerCategories } from "../lib/categories";
import { useCourseStore } from "../lib/course-store";
import { getLayerDefinition } from "../lib/layer-definitions";
import { getAllTemplates, type NetworkTemplate } from "../lib/templates";
import { useGraphActions } from "../lib/use-graph-actions";
import { useUiStore } from "../lib/ui-store";
import { LayerGlyph } from "./LayerGlyph";
import { NetworkPreview } from "./NetworkPreview";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Icon } from "./ui/icon";

interface Item {
  id: string;
  group: string;
  name: string;
  description: string;
  template?: NetworkTemplate;
  run: () => void;
}

export function QuickAdd() {
  const quickAdd = useUiStore((state) => state.quickAdd);
  const close = useUiStore((state) => state.closeQuickAdd);

  return (
    <Dialog open={quickAdd !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className="mt-[12vh] flex max-h-[min(560px,76vh)] max-w-xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">
          {quickAdd?.edgeId ? "Insert a layer" : "Add a layer or template"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Type to search, use the arrow keys to move and Enter to add.
        </DialogDescription>
        <QuickAddList edgeId={quickAdd?.edgeId} onDone={close} />
      </DialogContent>
    </Dialog>
  );
}

function QuickAddList({ edgeId, onDone }: { edgeId?: string; onDone: () => void }) {
  const actions = useGraphActions();
  const allowed = useCourseStore((state) => state.allowedLayers());
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const all = useMemo<Item[]>(() => {
    const layers = getLayerCategories().flatMap(({ name, layerTypes }) =>
      layerTypes
        .filter((type) => !allowed || allowed.includes(type))
        // Nothing can come before an Input or after an Output.
        .filter((type) => !edgeId || (type !== "Input" && type !== "Output"))
        .map((type) => ({
          id: type,
          group: name,
          name: type,
          description: getLayerDefinition(type)?.metadata.description ?? "",
          run: () => actions.addLayer(type, edgeId),
        }))
    );
    if (edgeId || allowed) return layers;
    const templates = getAllTemplates().map((template) => ({
      id: template.id,
      group: "Templates",
      name: template.name,
      description: template.description,
      template,
      run: () => actions.addTemplate(template.id),
    }));
    return [...layers, ...templates];
  }, [actions, edgeId, allowed]);

  const items = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = all.filter(({ name, description, group }) => {
      const text = `${name} ${description} ${group}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    if (words.length === 0) return matches;
    // Names first: "drop" should offer Dropout before a layer that mentions it.
    const inName = (item: Item) => item.name.toLowerCase().includes(words[0]);
    return [...matches.filter(inName), ...matches.filter((item) => !inName(item))];
  }, [all, query]);

  const choose = (item?: Item) => {
    if (!item) return;
    onDone();
    item.run();
  };

  const moveTo = (index: number) => {
    const next = (index + items.length) % items.length;
    setActive(next);
    listRef.current?.querySelector(`#quick-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") choose(items[active]);
    else if (event.key === "ArrowDown" && items.length > 0) moveTo(active + 1);
    else if (event.key === "ArrowUp" && items.length > 0) moveTo(active - 1);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-3">
        <Icon name="search" className="size-5 text-ink-faint" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="quick-list"
          aria-activedescendant={items.length > 0 ? `quick-${active}` : undefined}
          aria-label="Search layers and templates"
          placeholder={edgeId ? "Insert a layer" : "Add a layer or template"}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-faint"
        />
      </div>
      <ul ref={listRef} id="quick-list" role="listbox" className="min-h-0 flex-1 overflow-y-auto border-t border-rule-soft p-2">
        {items.map((item, index) => (
          <li key={item.id} role="presentation">
            {!query && item.group !== items[index - 1]?.group && (
              <p className="px-3 pb-1.5 pt-3 text-[13px] text-ink-muted">{item.group}</p>
            )}
            <div
              id={`quick-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(item)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2",
                index === active && "bg-raised"
              )}
            >
              {!item.template && <LayerGlyph type={item.name} />}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium leading-tight text-ink">{item.name}</span>
                <span className="block truncate text-[13px] text-ink-muted">{item.description}</span>
              </span>
              {item.template && <NetworkPreview network={item.template.network} width={170} height={36} />}
              {index === active && !item.template && <kbd className="text-xs text-ink-muted">Enter</kbd>}
            </div>
          </li>
        ))}
        {items.length === 0 && (
          <li className="px-4 py-10 text-center text-sm text-ink-muted">
            Nothing matches "{query}". Try a layer such as Dense or Dropout.
          </li>
        )}
      </ul>
    </>
  );
}
