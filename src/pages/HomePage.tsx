// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Where to go: build a network, look inside one, or take a course. */
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { Credit } from "../home/Credit";
import { Poster } from "../home/Poster";
import { pictureOf } from "../home/objects";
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
import { note } from "../lib/visits";

const PLACE = "font-poster text-[clamp(36px,4.2vw,60px)] leading-[0.95]";

export default function HomePage() {
  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <TopBar page="home" />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Poster />
        <div className="mx-auto max-w-[1320px] px-6 pb-12 pt-16 max-sm:px-4 max-sm:pt-10">
          <div className="grid grid-cols-12 gap-4">
            <PlaygroundPanel />
            <DigitsPanel />
            <CoursesPanel />
          </div>
          <Templates />
          <Colophon />
        </div>
        <Credit />
      </main>
    </div>
  );
}

function PlaygroundPanel() {
  const project = useMemo(() => savedProject(PLAYGROUND), []);
  const count = project?.nodes.length ?? 0;
  const shown = count > 0 && project ? project : getTemplateById("image-classifier-lenet")!.network;

  return (
    <section className="relative col-span-12 grid min-h-[440px] overflow-hidden rounded-lg lg:grid-cols-2">
      <div className="flex flex-col items-start bg-[var(--poster-marigold)] p-8 text-on-poster max-sm:p-5 max-lg:pb-36">
        <h2 className={PLACE}>Playground</h2>
        <p className="mt-4 max-w-[38ch] text-[17px] leading-[26px]">
          Every layer and every setting is yours to change. Shapes are checked as you build, and the
          training code follows along.
        </p>
        <Button asChild variant="poster" size="lg" className="mt-7">
          <a href={hrefOf("playground")}>{count > 0 ? `Continue your ${count} layers` : "Open the playground"}</a>
        </Button>
      </div>
      <div className="relative grid place-items-center bg-chrome px-6 pb-10 pt-36 lg:pb-16 lg:pt-6">
        {/* Built from parts, like the network next to it. */}
        <img src={pictureOf("automaton")} alt="" loading="lazy" className="pointer-events-none absolute w-[280px] max-w-none max-lg:-top-[96px] max-lg:right-4 lg:-bottom-14 lg:-left-[300px] lg:w-[430px]" />
        <NetworkPreview network={shown as NetworkTemplate["network"]} width={Math.min(480, window.innerWidth - 80)} height={190} maxScale={2.2} />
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
    <section className={"col-span-7 flex flex-col overflow-hidden rounded-lg bg-chrome max-lg:col-span-12"}>
      <div className="flex h-[300px] flex-col items-center justify-center gap-6 overflow-hidden bg-sunken px-4">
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
      <div className="flex flex-1 flex-col items-start p-8 max-sm:p-5">
        <h2 className={PLACE}>Handwritten digits</h2>
        <p className="mb-7 mt-4 max-w-[46ch] text-[17px] leading-[26px] text-ink-2">
          Draw a digit and follow it through a network that reads {(TEST_ACCURACY * 100).toFixed(1)}% of
          test digits correctly. {STEPS.length} guided steps.
        </p>
        <Button asChild size="lg" className="mt-auto">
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
    <section className="relative col-span-5 flex min-h-[540px] flex-col items-start overflow-hidden rounded-lg bg-[var(--poster-pink)] p-8 text-on-poster max-lg:col-span-12 max-sm:p-5">
      <h2 className={PLACE}>{course.title}</h2>
      <p className="mt-4 max-w-[34ch] text-[17px] leading-[26px]">
        {course.lessons.length} lessons, about {minutesOf(course)} minutes. You end with a digit classifier you built yourself.
      </p>
      <Button asChild variant="poster" size="lg" className="mt-7">
        <a href={hrefOf("courses")}>{finished > 0 ? "Continue course" : "See the course"}</a>
      </Button>
      <img src={pictureOf("monkey")} alt="" loading="lazy" className="pointer-events-none absolute -bottom-[150px] right-2 h-[430px] max-w-none" />
    </section>
  );
}

function Templates() {
  // Opened like a shared link, so it asks before it takes the place of any work.
  const open = async ({ id }: NetworkTemplate) => {
    const graph = createTemplate(id, { x: 0, y: 0 });
    if (!graph) return;
    note("opened template", id);
    const packed = await packProject({ ...graph, training: DEFAULT_TRAINING });
    window.location.hash = `${hrefOf("playground")}?n=${packed}`;
  };
  return (
    <section className="mt-20 max-sm:mt-14">
      <h2 className="font-poster text-[34px] leading-10">Start from a finished network</h2>
      <ul className="mt-5">
        {getAllTemplates().map((template) => (
          <li key={template.id} className="border-t border-rule-soft">
            <button type="button" onClick={() => void open(template)} className="group/item flex w-full items-center gap-6 rounded-sm px-2 py-4 text-left hover:bg-chrome">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-6">{template.name}</span>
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

function Colophon() {
  return (
    <div className="mt-16 flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-rule-soft pt-5 text-[13px] leading-5 text-ink-muted">
      <p>Objects from The Cleveland Museum of Art and The Metropolitan Museum of Art.</p>
      <p>Your networks stay in this browser. Visits are counted without cookies.</p>
    </div>
  );
}
