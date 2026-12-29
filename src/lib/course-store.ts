// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Which lesson is open, and what has been done so far. */
import type { Edge, Node } from "@xyflow/react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { COURSES, type Course, type CourseLesson, type CourseTask, type TaskRequirement } from "../lessons/courses";
import type { LayerData } from "./dag-parser";

interface CourseProgress {
  courseId: string;
  tasksCompleted: string[];
  lastAccessedAt: string;
}

interface CourseState {
  userProgress: Record<string, CourseProgress>;
  active: { course: Course; lesson: CourseLesson } | null;
  /** Open a course at a lesson, or where it was left. */
  enter: (courseId: string, lessonId?: string) => void;
  leave: () => void;
  completeTasks: (taskIds: string[]) => void;
  reset: (courseId: string) => void;
  /** The layers the open lesson is about, or null when every layer is fine. */
  allowedLayers: () => string[] | null;
}

type Done = Pick<CourseProgress, "tasksCompleted"> | undefined;

const isDone = (task: CourseTask, done: Done) => done?.tasksCompleted.includes(task.id) ?? false;

export const tasksLeft = (lesson: CourseLesson, done: Done) => lesson.tasks.filter((task) => !isDone(task, done));

/** A lesson opens when everything before it is done. */
export const isOpen = ({ lessons }: Course, index: number, done: Done) =>
  lessons.slice(0, index).every((lesson) => tasksLeft(lesson, done).length === 0);

export const lessonsDone = ({ lessons }: Course, done: Done) =>
  lessons.filter((lesson) => tasksLeft(lesson, done).length === 0).length;

export const useCourseStore = create<CourseState>()(
  persist(
    (set, get) => ({
      userProgress: {},
      active: null,

      enter: (courseId, lessonId) => {
        const course = COURSES.find(({ id }) => id === courseId);
        if (!course) return;
        const done = get().userProgress[courseId];
        const asked = course.lessons.findIndex(({ id }) => id === lessonId);
        const next = course.lessons.findIndex((lesson) => tasksLeft(lesson, done).length > 0);
        const index = asked >= 0 && isOpen(course, asked, done) ? asked : Math.max(0, next);
        set({ active: { course, lesson: course.lessons[index] } });
      },

      leave: () => set({ active: null }),

      completeTasks: (taskIds) => {
        const { active, userProgress } = get();
        if (!active || taskIds.length === 0) return;
        const { id } = active.course;
        const before = userProgress[id]?.tasksCompleted ?? [];
        set({
          userProgress: {
            ...userProgress,
            [id]: {
              courseId: id,
              tasksCompleted: [...new Set([...before, ...taskIds])],
              lastAccessedAt: new Date().toISOString(),
            },
          },
        });
      },

      reset: (courseId) =>
        set(({ userProgress }) => ({
          userProgress: Object.fromEntries(Object.entries(userProgress).filter(([id]) => id !== courseId)),
        })),

      allowedLayers: () => get().active?.lesson.allowedLayers ?? null,
    }),
    {
      name: "course-progress-storage",
      partialize: ({ userProgress }) => ({ userProgress }),
    }
  )
);

/* ----------------------------------------------------------------- checking */

const dataOf = (node?: Node) => node?.data as LayerData | undefined;

/** Whether the network on the stage does what a task asks for. */
export function meets(requirement: TaskRequirement, nodes: Node[], edges: Edge[]): boolean {
  const { type, layerType, layerCount = 1, parameterKey = "", parameterValue } = requirement;
  const typeOf = (id: string) => dataOf(nodes.find((node) => node.id === id))?.type;
  const layers = nodes.filter((node) => dataOf(node)?.type === layerType);

  switch (type) {
    case "layer":
      return layers.length >= layerCount;
    case "connection":
      return edges.some(
        ({ source, target }) =>
          typeOf(source) === requirement.sourceLayerType && typeOf(target) === requirement.targetLayerType
      );
    case "parameter":
      return layers.some(
        (node) => String(dataOf(node)?.params?.[parameterKey]).toLowerCase() === String(parameterValue).toLowerCase()
      );
    case "structure": {
      // One layer starts the network. All the others need something before them.
      const fed = new Set(edges.map(({ target }) => target));
      return nodes.length >= layerCount && nodes.filter(({ id }) => !fed.has(id)).length === 1;
    }
  }
}

export const isTaskMet = (task: CourseTask, nodes: Node[], edges: Edge[]) =>
  task.requirements.every((requirement) => meets(requirement, nodes, edges));
