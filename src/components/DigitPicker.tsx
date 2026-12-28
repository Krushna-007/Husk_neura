/** Chooses the handwritten digit that goes through the network. */
import { cn } from "@/lib/utils";
import { useUiStore } from "../lib/ui-store";

export function DigitPicker() {
  const { digit, setDigit } = useUiStore();
  return (
    <div role="radiogroup" aria-label="Sample digit" className="nodrag flex w-max">
      {Array.from({ length: 10 }, (_, value) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={value === digit}
          aria-label={`Send a ${value} through the network`}
          onClick={(event) => {
            event.stopPropagation();
            setDigit(value);
          }}
          className={cn(
            "h-6 w-[17px] shrink-0 rounded-sm font-mono text-xs",
            value === digit ? "bg-brand text-on-brand" : "text-ink-muted hover:bg-raised hover:text-ink"
          )}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
