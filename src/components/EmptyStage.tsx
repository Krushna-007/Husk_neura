/** The first thing people see: finished networks to open, all running. */
import { getAllTemplates } from "../lib/templates";
import { templateSize } from "../lib/templates/size";
import { useGraphActions } from "../lib/use-graph-actions";
import { DigitPicker } from "./DigitPicker";
import { NetworkPreview } from "./NetworkPreview";
import { Button } from "./ui/button";

export function EmptyStage() {
  const actions = useGraphActions();

  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[860px] flex-col justify-center px-6 pb-6 pt-14">
        <h1 className="text-[clamp(28px,3vw,40px)] leading-[1.08] tracking-[-0.03em]">
          See what every layer sees
        </h1>
        <p className="mt-3 max-w-[56ch] text-[15px] leading-6 text-ink-2">
          Open a network and take it apart, or start from your data. Each layer draws what it
          computes, and the Python writes itself.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button onClick={() => actions.addLayer("Input")}>Start with an Input layer</Button>
          <div className="flex items-center gap-3 text-[13px] text-ink-muted">
            Sample digit
            <DigitPicker />
          </div>
        </div>
        <ul className="mt-7 animate-rise border-t border-rule-soft">
          {getAllTemplates().map((template) => (
            <li key={template.id} className="border-b border-rule-soft">
              <button
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("templateId", template.id);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onClick={() => actions.addTemplate(template.id)}
                className="flex w-full items-center justify-between gap-6 px-2 py-3 text-left transition-colors duration-150 hover:bg-chrome max-sm:flex-col max-sm:items-start max-sm:gap-3"
              >
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium leading-5 text-ink">{template.name}</span>
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-muted">
                    {templateSize(template)}
                  </span>
                </span>
                <NetworkPreview template={template} width={430} height={50} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
