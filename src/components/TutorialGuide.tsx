/** A short tour. Six cards, each about one thing people do. */
import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { runLayer } from "../lib/activations";
import { createSample } from "../lib/activations/samples";
import { getAllTemplates, getTemplateById } from "../lib/templates";
import { useUiStore } from "../lib/ui-store";
import { keyLabel } from "../lib/use-shortcuts";
import { DigitPicker } from "./DigitPicker";
import { LayerThumbnail, Thumbnail } from "./LayerThumbnail";
import { NetworkPreview } from "./NetworkPreview";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const PREVIEW = { width: 440, height: 150 };

function TemplatePicture({ id }: { id: string }) {
  const template = getTemplateById(id) ?? getAllTemplates()[0];
  return <NetworkPreview template={template} {...PREVIEW} />;
}

/** The same digit after losing more and more of itself. */
function DropoutPicture() {
  const digit = useUiStore((state) => state.digit);
  const pictures = useMemo(() => {
    const sample = createSample({}, [28, 28, 1], digit);
    return [0.1, 0.4, 0.8].map((rate) => ({ rate, tensor: runLayer("Dropout", { rate }, [sample], 1) }));
  }, [digit]);
  return (
    <div className="flex gap-6">
      {pictures.map(({ rate, tensor }) => (
        <figure key={rate}>
          <Thumbnail tensor={tensor} size={112} />
          <figcaption className="mt-2 font-mono text-xs text-ink-muted">rate {rate}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function LayersPicture() {
  return (
    <div className="flex gap-6">
      {["Conv2D", "MaxPool2D", "LSTM"].map((type) => (
        <figure key={type}>
          <LayerThumbnail type={type} size={112} />
          <figcaption className="mt-2 text-xs text-ink-muted">{type}</figcaption>
        </figure>
      ))}
    </div>
  );
}

interface Step {
  title: string;
  body: string;
  tips: string[];
  picture: ReactNode;
}

const STEPS: Step[] = [
  {
    title: "Watch a network compute",
    body: "Build a network from layers and get Keras or PyTorch you can run. A sample goes in on the left, and each layer draws what it makes of it.",
    tips: ["The weights are random until you train, so the answers are guesses. Try another digit:"],
    picture: <TemplatePicture id="image-classifier-lenet" />,
  },
  {
    title: "Add a layer",
    body: "Click a layer in the library and it joins the end of your network, already connected. Drag it instead to choose the spot.",
    tips: [
      `Press ${keyLabel("mod+k")} to search every layer without leaving the keyboard.`,
      "Select a layer first and the new one goes right after it.",
    ],
    picture: <LayersPicture />,
  },
  {
    title: "Connect and rearrange",
    body: "Drag from the right side of one layer to the left side of another. Brighter wires carry stronger values.",
    tips: [
      "Point at a connection to insert a layer or remove it.",
      `Press ${keyLabel("shift+t")} to tidy the layout.`,
    ],
    picture: <TemplatePicture id="dense-autoencoder" />,
  },
  {
    title: "Change a layer",
    body: "Select a layer to set its units, kernel, activation and more. Move a slider and every layer after it redraws.",
    tips: [
      "Red means the shapes do not fit. The message says why.",
      "Delete removes what is selected, and Undo brings it back.",
    ],
    picture: <DropoutPicture />,
  },
  {
    title: "Read the result",
    body: "Code shows the Python for your network. Inspector shows where its parameters and memory go, layer by layer.",
    tips: ["Copy the code or download it as a Python file."],
    picture: <LayerThumbnail type="Output" size={150} />,
  },
  {
    title: "Keep your work",
    body: "Your network is saved in this browser as you build. Export it as a file to share it or open it on another computer.",
    tips: ["Import opens a file made with Export."],
    picture: <LayerThumbnail type="Input" size={150} />,
  },
];

interface TutorialGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TutorialGuide({ isOpen, onClose }: TutorialGuideProps) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;

  const close = () => {
    onClose();
    setIndex(0);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-[520px] gap-0 overflow-hidden p-0" showCloseButton={false}>
        <div className="grid h-56 place-items-center overflow-hidden border-b border-rule-soft bg-paper">
          {step.picture}
        </div>
        <div className="p-6">
          <div className="min-h-[180px]">
            <DialogTitle className="text-2xl">{step.title}</DialogTitle>
            <DialogDescription className="mt-2 text-[15px]">{step.body}</DialogDescription>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-ink-2">
              {step.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            {index === 0 && <DigitPicker />}
          </div>
          <div className="mt-5 flex items-center gap-2">
            <div role="group" aria-label="Tour steps" className="mr-auto flex">
              {STEPS.map(({ title }, i) => (
                <button
                  key={title}
                  type="button"
                  aria-label={title}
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
            <Button onClick={isLast ? close : () => setIndex(index + 1)}>
              {isLast ? "Start building" : "Next"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
