/**
 * Every layer and template along the bottom, each showing what it does to the
 * current sample. Click to add, or drag to a spot on the stage.
 */
import { useRef, useState, type DragEvent, type ReactNode, type WheelEvent } from "react";

import { getLayerCategories } from "../lib/categories";
import { useCourseStore } from "../lib/course-store";
import { useFlowStore } from "../lib/flow-store";
import { getLayerDefinition } from "../lib/layer-definitions";
import { getAllTemplates } from "../lib/templates";
import { templateSize } from "../lib/templates/size";
import { useUiStore } from "../lib/ui-store";
import { useGraphActions } from "../lib/use-graph-actions";
import { keyLabel } from "../lib/use-shortcuts";
import { LayerThumbnail } from "./LayerThumbnail";
import { NetworkPreview } from "./NetworkPreview";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";

type View = "layers" | "templates";

const VIEWS: { value: View; label: string }[] = [
  { value: "layers", label: "Layers" },
  { value: "templates", label: "Templates" },
];

const THUMBNAIL = 52;

export function Library() {
  const [view, setView] = useState<View>("layers");
  const stripRef = useRef<HTMLDivElement>(null);
  const openQuickAdd = useUiStore((state) => state.openQuickAdd);
  const isEmpty = useFlowStore((state) => state.nodes.length === 0);
  const actions = useGraphActions();
  const { isCourseMode, getCurrentAllowedLayers } = useCourseStore();

  const allowed = isCourseMode ? getCurrentAllowedLayers() : [];
  const isAllowed = (type: string) => allowed.length === 0 || allowed.includes(type);
  const categories = getLayerCategories()
    .map((category) => ({ ...category, layerTypes: category.layerTypes.filter(isAllowed) }))
    .filter(({ layerTypes }) => layerTypes.length > 0);
  // A lesson that limits the layers also limits templates to those layers.
  const templates = getAllTemplates().filter(({ network }) =>
    network.nodes.every((node) => isAllowed(String(node.data.type)))
  );

  // A mouse wheel only turns one way, and this strip only moves the other.
  const handleWheel = (event: WheelEvent) => {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    stripRef.current?.scrollBy({ left: event.deltaY });
  };

  const handleViewChange = (next: View) => {
    setView(next);
    stripRef.current?.scrollTo({ left: 0 });
  };

  return (
    <section aria-label="Library" className="flex h-[132px] shrink-0 border-t border-rule-soft bg-chrome">
      <div className="flex w-[176px] shrink-0 flex-col justify-between border-r border-rule-soft px-4 pb-4 pt-2 max-sm:w-[132px] max-sm:px-3">
        <Segmented label="Library" options={VIEWS} value={view} onChange={handleViewChange} className="max-sm:gap-3" />
        {/* An empty stage has its own first step to press. */}
        <Button size="sm" variant={isEmpty ? "outline" : "default"} className="w-full" onClick={() => openQuickAdd()}>
          <Icon name="plus" />
          Add layer
          <kbd className="text-xs opacity-70 max-sm:hidden">{keyLabel("mod+k")}</kbd>
        </Button>
      </div>

      <div
        ref={stripRef}
        onWheel={handleWheel}
        className="no-scrollbar flex min-w-0 flex-1 gap-7 overflow-x-auto px-4 pt-3"
      >
        {view === "layers" ? (
          categories.map(({ key, name, layerTypes }) => (
            <section key={key} className="shrink-0">
              <h2 className="text-xs font-normal leading-4 tracking-normal text-ink-muted">{name}</h2>
              <ul className="mt-1 flex">
                {layerTypes.map((type) => (
                  <li key={type}>
                    <LibraryItem
                      kind="layerType"
                      id={type}
                      name={type}
                      description={getLayerDefinition(type)?.metadata.description}
                      onAdd={() => actions.addLayer(type)}
                    >
                      <LayerThumbnail type={type} size={THUMBNAIL} />
                    </LibraryItem>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : templates.length === 0 ? (
          <p className="self-center pb-3 text-[13px] text-ink-muted">
            This lesson uses single layers. Templates come back when you leave the course.
          </p>
        ) : (
          <ul className="flex gap-3">
            {templates.map((template) => (
              <li key={template.id}>
                <LibraryItem
                  kind="templateId"
                  id={template.id}
                  name={template.name}
                  description={template.description}
                  detail={templateSize(template)}
                  onAdd={() => actions.addTemplate(template.id)}
                >
                  <NetworkPreview template={template} width={300} height={THUMBNAIL} />
                </LibraryItem>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

interface LibraryItemProps {
  kind: "layerType" | "templateId";
  id: string;
  name: string;
  description?: string;
  detail?: string;
  onAdd: () => void;
  children: ReactNode;
}

function LibraryItem({ kind, id, name, description, detail, onAdd, children }: LibraryItemProps) {
  const handleDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(kind, id);
    event.dataTransfer.effectAllowed = "move";
  };
  return (
    <button
      type="button"
      draggable
      title={description}
      aria-label={`Add ${name}`}
      onDragStart={handleDragStart}
      onClick={onAdd}
      className="press flex min-w-[68px] cursor-grab flex-col gap-1.5 rounded-md p-2 text-left hover:bg-raised active:cursor-grabbing"
    >
      {children}
      <span className="whitespace-nowrap text-xs leading-4 text-ink-2">{name}</span>
      {detail && <span className="whitespace-nowrap text-xs leading-4 text-ink-muted">{detail}</span>}
    </button>
  );
}
