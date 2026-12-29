// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** A guided look inside a network that reads handwritten digits. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { TopBar } from "../components/TopBar";
import { Button } from "../components/ui/button";
import { Icon } from "../components/ui/icon";
import { DrawPad } from "../lessons/digits/DrawPad";
import { useLessonStore } from "../lessons/digits/lesson-store";
import { EXAMPLES, read, strongest, type Reading, type Sample } from "../lessons/digits/network";
import { Stage, type Pick } from "../lessons/digits/Stage";
import { STEPS, type Step } from "../lessons/digits/steps";
import { Workings } from "../lessons/digits/Workings";
import { go, useRoute } from "../lib/router";
import { note } from "../lib/visits";

const START = EXAMPLES[7];

/** Look at the brightest place first, where there is something to see. */
function startPick(reading: Reading): Pick {
  const place = strongest(reading.relu1.data);
  const pixel = Math.floor(place / 8);
  return {
    first: place % 8,
    second: strongest(reading.conv2.data) % 16,
    neuron: strongest(reading.dense1.data),
    x: pixel % 28,
    y: Math.floor(pixel / 28),
  };
}

export default function DigitsPage() {
  const { part } = useRoute();
  const { lastStep, visit } = useLessonStore();
  const asked = Number(part ?? lastStep);
  const step = Number.isInteger(asked) && asked >= 1 && asked <= STEPS.length ? asked : 1;

  const [drawing, setDrawing] = useState<{ pixels: Float32Array; sample: Sample | null }>({ pixels: START.pixels, sample: START });
  const [seeAll, setSeeAll] = useState(false);
  const reading = useMemo(() => read(drawing.pixels), [drawing.pixels]);
  const [pick, setPick] = useState(() => startPick(reading));

  const handlePick = useCallback((change: Partial<Pick>) => setPick((before) => ({ ...before, ...change })), []);
  const handleSample = useCallback((sample: Sample) => {
    setDrawing({ pixels: sample.pixels, sample });
    setPick(startPick(read(sample.pixels)));
  }, []);
  const handleStep = useCallback((next: number) => {
    setSeeAll(false);
    go("digits", next);
  }, []);

  useEffect(() => {
    visit(step);
  }, [step, visit]);

  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <TopBar page="digits">
        <Button variant="ghost" size="sm" aria-pressed={seeAll} disabled={step === 9} onClick={() => setSeeAll(!seeAll)}>
          <Icon name={seeAll ? "search" : "layout-grid"} />
          {seeAll ? "Back to step" : "See all layers"}
        </Button>
      </TopBar>
      <div className="flex min-h-0 flex-1 max-lg:flex-col-reverse">
        <aside aria-label="Guide" className="flex w-[400px] shrink-0 flex-col border-r border-rule-soft bg-chrome max-lg:min-h-0 max-lg:w-full max-lg:flex-1 max-lg:border-r-0 max-lg:border-t">
          <Guide step={step} onStep={handleStep}>
            <Workings step={step} reading={reading} pick={pick} onPick={handlePick} sample={drawing.sample} onSample={handleSample} />
          </Guide>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col max-lg:h-[52%] max-lg:flex-none">
          <div className="min-h-0 flex-1">
            <Stage reading={reading} step={step} seeAll={seeAll} pick={pick} onPick={handlePick} onStep={handleStep} />
          </div>
          <DrawPad reading={reading} sample={drawing.sample} onDraw={(pixels) => setDrawing({ pixels, sample: null })} onSample={handleSample} />
        </main>
      </div>
    </div>
  );
}

function Guide({ step, onStep, children }: { step: number; onStep: (step: number) => void; children: React.ReactNode }) {
  const answers = useLessonStore((state) => state.answers);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { title, text, task, quiz } = STEPS[step - 1];
  const isLast = step === STEPS.length;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step]);

  return (
    <>
      <nav aria-label="Steps" className="flex shrink-0 gap-1 px-5 pt-4">
        {STEPS.map((each, i) => (
          <button
            key={each.title}
            type="button"
            aria-label={`Step ${i + 1}: ${each.title}`}
            aria-current={i + 1 === step ? "step" : undefined}
            title={each.title}
            onClick={() => onStep(i + 1)}
            className="group/step flex h-5 flex-1 items-center"
          >
            <span
              className={cn(
                "h-1 w-full rounded-pill transition-colors duration-150",
                i + 1 === step ? "bg-brand" : answers[i + 1] === each.quiz.correct ? "bg-brand-edge" : "bg-rule group-hover/step:bg-ink-faint"
              )}
            />
          </button>
        ))}
      </nav>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-3">
        <h1 className="text-[22px] leading-7 tracking-[-0.02em]">{title}</h1>
        {text.map((paragraph) => (
          <p key={paragraph} className="mt-3 text-[15px] leading-6 text-ink-2">
            {paragraph}
          </p>
        ))}
        <p className="mb-3 mt-5 text-[15px] leading-6 text-ink">{task}</p>
        {children}
        <Quiz key={step} step={step} quiz={quiz} />
      </div>
      <footer className="flex shrink-0 justify-between gap-2 border-t border-rule-soft px-5 py-3">
        <Button variant="ghost" disabled={step === 1} onClick={() => onStep(step - 1)}>
          Back
        </Button>
        {isLast ? (
          <Button onClick={() => go("playground")}>
            Build your own
            <Icon name="arrow-right" />
          </Button>
        ) : (
          <Button onClick={() => onStep(step + 1)}>
            Next
            <Icon name="arrow-right" />
          </Button>
        )}
      </footer>
    </>
  );
}

function Quiz({ step, quiz }: { step: number; quiz: Step["quiz"] }) {
  const { answers, answer } = useLessonStore();
  const chosen = answers[step];
  const isRight = chosen === quiz.correct;

  return (
    <section aria-label="Check yourself" className="mt-6">
      <h2 className="text-[15px] leading-6">{quiz.question}</h2>
      <div className="mt-2 space-y-1.5">
        {quiz.options.map((option, i) => {
          const isChosen = i === chosen;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isChosen}
              onClick={() => {
                answer(step, i);
                note("answered digits question", `step ${step}`);
              }}
              className={cn(
                "press flex w-full items-center justify-between gap-3 rounded-md bg-raised px-3 py-2.5 text-left text-sm leading-5 hover:bg-rule-soft",
                isChosen && (isRight ? "outline outline-1 outline-success" : "outline outline-1 outline-danger")
              )}
            >
              {option}
              {isChosen && <Icon name={isRight ? "check" : "x"} className={isRight ? "text-success" : "text-danger"} />}
            </button>
          );
        })}
      </div>
      {chosen !== undefined && (
        <p role="status" className="mt-3 text-sm leading-[22px] text-ink-2">
          {isRight ? `Right. ${quiz.because}` : "Not quite. Look at the numbers above and try another."}
        </p>
      )}
    </section>
  );
}
