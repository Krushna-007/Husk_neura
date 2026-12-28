/** Where to go: build a network, look inside one, or take a course. */
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { LayerGlyph } from "../components/LayerGlyph";
import { NetworkPreview } from "../components/NetworkPreview";
import { TopBar } from "../components/TopBar";
import { Button } from "../components/ui/button";
import { Icon } from "../components/ui/icon";
import { COURSES, minutesOf } from "../lessons/courses";
import { useLessonStore } from "../lessons/digits/lesson-store";
import { EXAMPLES, read, TEST_ACCURACY } from "../lessons/digits/network";
import { cssColour } from "../lessons/digits/picture";
import { PixelSheet } from "../lessons/digits/PixelSheet";
import { STEPS } from "../lessons/digits/steps";
import { lessonsDone, useCourseStore } from "../lib/course-store";
import { createTemplate } from "../lib/graph-edit";
import { packProject, PLAYGROUND, savedProject } from "../lib/project-file";
import { hrefOf } from "../lib/router";
import { getAllTemplates, getTemplateById, type NetworkTemplate } from "../lib/templates";
import { templateSize } from "../lib/templates/size";
import { DEFAULT_TRAINING } from "../lib/training";

const PANEL = "overflow-hidden rounded-lg bg-chrome shadow-md";

export default function HomePage() {
  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <TopBar page="home" />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1200px] px-6 pb-20 pt-14 max-sm:px-4 max-sm:pt-9">
          <h1 className="max-w-[18ch] text-[52px] leading-[56px] tracking-[-0.035em] max-sm:text-[36px] max-sm:leading-[40px]">
            Build a neural network and see how it works
          </h1>
          <p className="mt-4 max-w-[54ch] text-[17px] leading-7 text-ink-2">
            Put layers together and take the Keras or PyTorch code with you, or go inside a trained
            network one step at a time.
          </p>
          <div className="mt-10 grid grid-cols-12 gap-4">
            <PlaygroundPanel />
            <DigitsPanel />
            <CoursesPanel />
          </div>
          <Templates />
        </div>
      </main>
    </div>
  );
}

function PlaygroundPanel() {
  const project = useMemo(() => savedProject(PLAYGROUND), []);
  const count = project?.nodes.length ?? 0;
  const shown = count > 0 && project ? project : getTemplateById("image-classifier-lenet")!.network;

  return (
    <section className={cn(PANEL, "col-span-7 flex flex-col max-lg:col-span-12")}>
      <div className="grid h-[248px] place-items-center overflow-hidden bg-sunken px-6">
        <NetworkPreview network={shown as NetworkTemplate["network"]} width={Math.min(560, window.innerWidth - 96)} height={170} maxScale={2.2} />
      </div>
      <div className="flex flex-1 flex-col items-start p-6">
        <h2 className="text-[22px] leading-7 tracking-[-0.02em]">Playground</h2>
        <p className="mb-5 mt-1.5 max-w-[52ch] text-[15px] leading-6 text-ink-2">
          Every layer and every setting is yours to change. Shapes are checked as you build, and the
          training code follows along.
        </p>
        <Button asChild className="mt-auto">
          <a href={hrefOf("playground")}>{count > 0 ? `Continue your ${count} layers` : "Open the playground"}</a>
        </Button>
      </div>
    </section>
  );
}

function DigitsPanel() {
  const [digit, setDigit] = useState(5);
  const { answers, lastStep } = useLessonStore();
  const reading = useMemo(() => read(EXAMPLES[digit].pixels), [digit]);
  const hasStarted = Object.keys(answers).length > 0;

  return (
    <section className={cn(PANEL, "col-span-5 flex flex-col max-lg:col-span-12")}>
      <div className="flex h-[248px] flex-col items-center justify-center gap-5 overflow-hidden bg-sunken px-4">
        <div className="flex items-center gap-5 max-sm:gap-3">
          <PixelSheet tensor={reading.input} scale={4.5} />
          <PixelSheet tensor={reading.conv1} columns={2} scale={1.1} />
          <PixelSheet tensor={reading.pool2} columns={4} scale={4} />
          <div aria-hidden className="w-16 space-y-[3px]">
            {Array.from(reading.output.data, (share, i) => (
              <div key={i} className="h-[9px]" style={{ width: `${Math.max(4, share * 100)}%`, background: cssColour(0.25 + share * 0.5) }} />
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label="Digit to read" className="flex">
          {EXAMPLES.map(({ label }) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={label === digit}
              onClick={() => setDigit(label)}
              className={cn("size-8 rounded-sm font-mono text-[13px]", label === digit ? "bg-raised text-brand" : "text-ink-muted hover:text-ink")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col items-start p-6">
        <h2 className="text-[22px] leading-7 tracking-[-0.02em]">Handwritten digits</h2>
        <p className="mb-5 mt-1.5 text-[15px] leading-6 text-ink-2">
          Draw a digit and follow it through a network that reads {(TEST_ACCURACY * 100).toFixed(1)}% of
          test digits correctly. {STEPS.length} guided steps.
        </p>
        <Button asChild variant="secondary" className="mt-auto">
          <a href={hrefOf("digits", hasStarted ? lastStep : 1)}>{hasStarted ? `Continue at step ${lastStep}` : "Start the walkthrough"}</a>
        </Button>
      </div>
    </section>
  );
}

function CoursesPanel() {
  const [course] = COURSES;
  const done = useCourseStore((state) => state.userProgress[course.id]);
  const finished = lessonsDone(course, done);

  return (
    <section className={cn(PANEL, "col-span-12 flex items-center justify-between gap-8 p-6 max-lg:flex-col max-lg:items-start")}>
      <div>
        <h2 className="text-[22px] leading-7 tracking-[-0.02em]">{course.title}</h2>
        <p className="mt-1.5 text-[15px] leading-6 text-ink-2">
          {course.lessons.length} lessons, about {minutesOf(course)} minutes. You end with a digit classifier you built yourself.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-6 max-sm:flex-col max-sm:items-start">
        <ol aria-label="Lessons" className="flex items-center">
          {["Input", "Dense", "Activation", "Output"].map((type, i) => (
            <li key={type} title={course.lessons[i]?.title} className="flex items-center">
              {i > 0 && <span aria-hidden className={cn("h-px w-5", i <= finished ? "bg-brand" : "bg-rule")} />}
              <LayerGlyph type={type} className="size-11 rounded-lg" />
            </li>
          ))}
        </ol>
        <Button asChild variant="secondary">
          <a href={hrefOf("courses")}>{done ? "Continue course" : "See the course"}</a>
        </Button>
      </div>
    </section>
  );
}

function Templates() {
  // Opened like a shared link, so it asks before it takes the place of any work.
  const open = async ({ id }: NetworkTemplate) => {
    const graph = createTemplate(id, { x: 0, y: 0 });
    if (!graph) return;
    const packed = await packProject({ ...graph, training: DEFAULT_TRAINING });
    window.location.hash = `${hrefOf("playground")}?n=${packed}`;
  };
  return (
    <section className="mt-14">
      <h2 className="text-[22px] leading-7 tracking-[-0.02em]">Start from a finished network</h2>
      <ul className="mt-4">
        {getAllTemplates().map((template) => (
          <li key={template.id} className="border-t border-rule-soft">
            <button type="button" onClick={() => void open(template)} className="group/item flex w-full items-center gap-6 rounded-sm px-2 py-4 text-left hover:bg-chrome">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-5">{template.name}</span>
                <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-muted">{templateSize(template)}</span>
              </span>
              <span className="max-md:hidden">
                <NetworkPreview network={template.network} width={420} height={48} />
              </span>
              <Icon name="arrow-right" className="text-ink-faint group-hover/item:text-ink" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
