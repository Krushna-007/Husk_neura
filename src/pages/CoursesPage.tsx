// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The list of courses, and a course while it is open. */
import { useLayoutEffect } from "react";

import { cn } from "@/lib/utils";
import { Editor } from "../components/Editor";
import { LayerGlyph } from "../components/LayerGlyph";
import { LessonPanel } from "../components/LessonPanel";
import { TopBar } from "../components/TopBar";
import { Button } from "../components/ui/button";
import { Icon } from "../components/ui/icon";
import { pictureOf } from "../home/objects";
import { COURSES, minutesOf, type Course } from "../lessons/courses";
import { isOpen, lessonsDone, tasksLeft, useCourseStore } from "../lib/course-store";
import { go, hrefOf, settle, useRoute } from "../lib/router";

/** The picture for a lesson is the layer it is about: the last one it allows that is new. */
const PICTURES = ["Input", "Dense", "Activation", "Output"];

export default function CoursesPage() {
  const { part } = useRoute();
  const { active, enter, leave } = useCourseStore();

  useLayoutEffect(() => {
    if (part) enter(part);
    // An address with a course that does not exist goes to the list.
    if (part && !COURSES.some(({ id }) => id === part)) settle("courses");
    return leave;
  }, [part, enter, leave]);

  if (part && active) {
    return (
      <Editor
        page="courses"
        workspace={`huskml_course_${active.course.id}`}
        lesson={<LessonPanel />}
        tools={
          <Button variant="ghost" size="sm" onClick={() => go("courses")}>
            Leave course
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <TopBar page="courses" />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <header className="relative overflow-hidden bg-[var(--poster-pink)] text-on-poster">
          <div className="mx-auto max-w-[880px] px-6 pb-16 pt-14 max-sm:px-4 max-sm:pb-40 max-sm:pt-9">
            <h1 className="font-poster text-[clamp(44px,6vw,84px)] leading-[0.92]">Courses</h1>
            <p className="mt-4 max-w-[38ch] text-[17px] leading-[26px]">
              Read a little, build a little. Each task ticks itself when your network is right.
            </p>
            <img src={pictureOf("monkey")} alt="" className="pointer-events-none absolute -bottom-[230px] right-[max(16px,calc(50%-440px))] h-[480px] max-w-none max-sm:-bottom-[190px] max-sm:h-[330px]" />
          </div>
        </header>
        <div className="mx-auto max-w-[880px] px-6 pb-16 pt-4 max-sm:px-4">
          {COURSES.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </main>
    </div>
  );
}

function CourseCard({ course }: { course: Course }) {
  const { userProgress, reset } = useCourseStore();
  const done = userProgress[course.id];
  const finished = lessonsDone(course, done);
  const hasStarted = (done?.tasksCompleted.length ?? 0) > 0;
  const isFinished = finished === course.lessons.length;

  return (
    <article className="mt-8 overflow-hidden rounded-lg bg-chrome shadow-md">
      <header className="flex flex-wrap items-end justify-between gap-4 p-6 max-sm:p-4">
        <div>
          <h2 className="text-xl leading-7">{course.title}</h2>
          <p className="mt-1 max-w-[52ch] text-sm leading-6 text-ink-2">{course.description}.</p>
          <p className="mt-1 text-[13px] text-ink-muted">
            {course.lessons.length} lessons, about {minutesOf(course)} minutes, for beginners
          </p>
        </div>
        <div className="flex gap-2">
          {hasStarted && (
            <Button variant="ghost" onClick={() => reset(course.id)}>
              Reset progress
            </Button>
          )}
          <Button asChild>
            <a href={hrefOf("courses", course.id)}>{isFinished ? "Go through it again" : hasStarted ? "Continue" : "Start course"}</a>
          </Button>
        </div>
      </header>
      <ol className="border-t border-rule-soft">
        {course.lessons.map((lesson, index) => {
          const complete = tasksLeft(lesson, done).length === 0;
          const open = isOpen(course, index, done);
          return (
            <li key={lesson.id} className={cn("flex items-center gap-4 border-t border-rule-soft px-6 py-4 first:border-t-0 max-sm:px-4", !open && "opacity-60")}>
              <LayerGlyph type={PICTURES[index] ?? "Dense"} className="size-11 rounded-lg" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] leading-5">{lesson.title}</h3>
                <p className="mt-0.5 text-[13px] leading-5 text-ink-muted">{lesson.description}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-ink-muted">
                {complete ? (
                  <>
                    <Icon name="circle-check" className="text-success" />
                    Done
                  </>
                ) : (
                  `${lesson.estimatedTime} min`
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
