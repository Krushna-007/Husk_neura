// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The open lesson: what to read, what to build, and whether it is right yet. */
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

import { cn } from "@/lib/utils";
import type { CourseTask } from "../lessons/courses";
import { isTaskMet, meets, tasksLeft, useCourseStore } from "../lib/course-store";
import { useFlowStore } from "../lib/flow-store";
import { go } from "../lib/router";
import { note } from "../lib/visits";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export function LessonPanel() {
  const { active, userProgress, enter, completeTasks } = useCourseStore();
  const { nodes, edges } = useFlowStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const tasksRef = useRef<HTMLElement>(null);
  const lesson = active?.lesson;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [lesson?.id]);

  // Tasks tick themselves as the network comes to match them, and stay done.
  useEffect(() => {
    if (!lesson) return;
    const met = tasksLeft(lesson, useCourseStore.getState().userProgress[active.course.id]).filter((task) =>
      isTaskMet(task, nodes, edges)
    );
    completeTasks(met.map(({ id }) => id));
    met.forEach(({ id }) => note("finished course task", id));
  }, [nodes, edges, lesson, active, completeTasks]);

  if (!active || !lesson) return null;
  const { course } = active;
  const done = userProgress[course.id];
  const left = tasksLeft(lesson, done);
  const index = course.lessons.indexOf(lesson);
  const next = course.lessons[index + 1];
  const isFinished = left.length === 0;

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-rule-soft px-4 pb-3 pt-3.5">
        <div className="flex gap-1" role="group" aria-label="Lessons">
          {course.lessons.map(({ id, title, tasks }, i) => {
            const finished = tasks.every((task) => done?.tasksCompleted.includes(task.id));
            const canOpen = i <= index || course.lessons.slice(0, i).every((each) => tasksLeft(each, done).length === 0);
            return (
              <button
                key={id}
                type="button"
                disabled={!canOpen}
                aria-label={`Lesson ${i + 1}: ${title}`}
                aria-current={i === index ? "step" : undefined}
                title={title}
                onClick={() => enter(course.id, id)}
                className="group/step flex h-4 flex-1 items-center disabled:cursor-not-allowed"
              >
                <span className={cn("h-1 w-full rounded-pill", i === index ? "bg-brand" : finished ? "bg-brand-edge" : "bg-rule", canOpen && "group-hover/step:bg-brand-hover")} />
              </button>
            );
          })}
        </div>
        <h2 className="mt-2 text-[15px] leading-5">{lesson.title}</h2>
        <button
          type="button"
          onClick={() => tasksRef.current?.scrollIntoView({ block: "start" })}
          className="mt-0.5 rounded-sm text-[13px] leading-5 text-ink-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {isFinished ? "All tasks done" : `${left.length} ${left.length === 1 ? "task" : "tasks"} left`}
        </button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="lesson">
          <ReactMarkdown>{lesson.content}</ReactMarkdown>
        </div>
        <section ref={tasksRef} aria-label="Tasks" className="mt-6 scroll-mt-4 space-y-2">
          <h3 className="text-[15px] leading-6">Build it</h3>
          {lesson.tasks.map((task) => (
            <Task key={task.id} task={task} isDone={done?.tasksCompleted.includes(task.id) ?? false} />
          ))}
        </section>
      </div>

      {isFinished && (
        <footer className="flex shrink-0 animate-rise items-center justify-between gap-3 border-t border-rule-soft px-4 py-3">
          <p role="status" className="text-[13px] leading-5 text-ink-2">
            {next ? "Lesson done." : "You built the whole network."}
          </p>
          {next ? (
            <Button size="sm" onClick={() => enter(course.id, next.id)}>
              Next lesson
              <Icon name="arrow-right" />
            </Button>
          ) : (
            <Button size="sm" onClick={() => go("digits")}>
              See one think
              <Icon name="arrow-right" />
            </Button>
          )}
        </footer>
      )}
    </div>
  );
}

function Task({ task, isDone }: { task: CourseTask; isDone: boolean }) {
  const { nodes, edges } = useFlowStore();
  const [showHints, setShowHints] = useState(false);

  return (
    <article className="rounded-md bg-raised p-3">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        <Icon name={isDone ? "circle-check" : "play"} className={isDone ? "text-success" : "text-ink-faint"} />
        {task.title}
      </h4>
      <ul className="mt-1.5 space-y-1 pl-6">
        {task.requirements.map((requirement) => {
          const isMet = isDone || meets(requirement, nodes, edges);
          return (
            <li key={requirement.description} className={cn("text-[13px] leading-5", isMet ? "text-ink-muted" : "text-ink-2")}>
              {requirement.description}
              {isMet && !isDone && ": done"}
            </li>
          );
        })}
      </ul>
      {!isDone && (
        <div className="mt-2 pl-6">
          <button
            type="button"
            aria-expanded={showHints}
            onClick={() => setShowHints(!showHints)}
            className="rounded-sm text-[13px] text-brand underline-offset-4 hover:underline"
          >
            {showHints ? "Hide hints" : "Show hints"}
          </button>
          {showHints && (
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[13px] leading-5 text-ink-2">
              {task.hints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </article>
  );
}
