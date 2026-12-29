// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Every layer and template, by kind. Click to add, or drag to a spot on the stage. */
import { useState, type DragEvent, type ReactNode } from "react";

import { getLayerCategories } from "../lib/categories";
import { useCourseStore } from "../lib/course-store";
import { blurbOf, describeLayer } from "../lib/layer-display";
import { getAllTemplates } from "../lib/templates";
import { templateSize } from "../lib/templates/size";
import { useGraphActions } from "../lib/use-graph-actions";
import { LayerGlyph } from "./LayerGlyph";
import { NetworkPreview } from "./NetworkPreview";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";

type View = "layers" | "templates";

const VIEWS: { value: View; label: string }[] = [
  { value: "layers", label: "Layers" },
  { value: "templates", label: "Templates" },
];

/** "conv" finds Conv2D by name, "overfitting" finds Dropout by what it does. */
const finds = (query: string, ...texts: string[]) => {
  const text = texts.join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
};

export function Palette() {
  const [view, setView] = useState<View>("layers");
  const [query, setQuery] = useState("");
  const actions = useGraphActions();
  // A lesson can limit the layers to the ones it is about.
  const allowed = useCourseStore((state) => state.allowedLayers());

  const categories = getLayerCategories()
    .map(({ layerTypes, ...category }) => ({
      ...category,
      layerTypes: layerTypes.filter(
        (type) => (!allowed || allowed.includes(type)) && finds(query, type, describeLayer(type), blurbOf(type), category.name)
      ),
    }))
    .filter(({ layerTypes }) => layerTypes.length > 0);
  const templates = getAllTemplates().filter(({ name, description, tags }) => finds(query, name, description, ...tags));
  const isTemplates = view === "templates" && !allowed;
  const isNothing = isTemplates ? templates.length === 0 : categories.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-3 pb-3 pt-2">
        {!allowed && <Segmented label="Palette" options={VIEWS} value={view} onChange={setView} className="px-1" />}
        <label className="mt-1 flex h-9 items-center gap-2 rounded-sm bg-sunken px-3 focus-within:outline focus-within:outline-2 focus-within:outline-brand">
          <Icon name="search" className="text-ink-faint" />
          <input
            type="search"
            aria-label={isTemplates ? "Search templates" : "Search layers"}
            placeholder={isTemplates ? "Search templates" : "Search layers"}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full min-w-0 bg-transparent text-[13px] text-ink !outline-none placeholder:text-ink-faint max-md:text-base"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {isNothing && (
          <p className="px-2 py-6 text-[13px] leading-5 text-ink-muted">
            Nothing matches “{query}”. Try a name such as Dense, or what it does, such as overfitting.
          </p>
        )}
        {isTemplates
          ? templates.map((template) => (
              <PaletteItem
                key={template.id}
                kind="templateId"
                id={template.id}
                name={template.name}
                onAdd={() => actions.addTemplate(template.id)}
                className="mb-1 block p-2.5"
              >
                <span className="flex h-12 items-center">
                  <NetworkPreview network={template.network} width={220} height={44} />
                </span>
                <span className="mt-1.5 block text-[13px] leading-[18px] text-ink">{template.name}</span>
                <span className="block text-xs leading-[17px] text-ink-muted">{templateSize(template)}</span>
              </PaletteItem>
            ))
          : categories.map(({ key, name, layerTypes }) => (
              <section key={key} className="mb-3">
                <h2 className="px-2 pb-1 pt-1.5 text-xs font-normal tracking-normal text-ink-muted">{name}</h2>
                {layerTypes.map((type) => (
                  <PaletteItem
                    key={type}
                    kind="layerType"
                    id={type}
                    name={type}
                    onAdd={() => actions.addLayer(type)}
                    className="flex items-center gap-2.5 px-2 py-1.5"
                  >
                    <LayerGlyph type={type} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] leading-[18px] text-ink">{type}</span>
                      <span className="block truncate text-xs leading-[17px] text-ink-muted" title={describeLayer(type)}>
                        {blurbOf(type)}
                      </span>
                    </span>
                    <Icon name="plus" className="text-ink-muted opacity-0 group-hover/item:opacity-100 group-focus-visible/item:opacity-100" />
                  </PaletteItem>
                ))}
              </section>
            ))}
      </div>
    </div>
  );
}

function PaletteItem({ kind, id, name, onAdd, className, children }: {
  kind: "layerType" | "templateId";
  id: string;
  name: string;
  onAdd: () => void;
  className: string;
  children: ReactNode;
}) {
  const handleDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(kind, id);
    event.dataTransfer.effectAllowed = "move";
  };
  return (
    <button
      type="button"
      draggable
      aria-label={`Add ${name}`}
      onDragStart={handleDragStart}
      onClick={onAdd}
      className={`press group/item w-full cursor-grab rounded-md text-left hover:bg-raised active:cursor-grabbing ${className}`}
    >
      {children}
    </button>
  );
}
