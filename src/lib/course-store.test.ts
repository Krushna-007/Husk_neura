// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import { beforeEach, describe, expect, it, vi } from "vitest";

import { COURSES } from "../lessons/courses";
import { isOpen, isTaskMet, lessonsDone, useCourseStore } from "./course-store";
import { addLayer, patchLayer, type Graph } from "./graph-edit";

// The store saves to the browser, which tests do not have.
vi.hoisted(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});

const [course] = COURSES;
const store = useCourseStore.getState;
const build = (...types: string[]) => types.reduce(addLayer, { nodes: [], edges: [] } as Graph);
const finish = (index: number) => store().completeTasks(course.lessons[index].tasks.map(({ id }) => id));

beforeEach(() => useCourseStore.setState({ userProgress: {}, active: null }));

describe("course progress", () => {
  it("opens lessons one after another and comes back where it was left", () => {
    store().enter(course.id, course.lessons[2].id);
    expect(store().active?.lesson.id).toBe(course.lessons[0].id);
    finish(0);
    const done = store().userProgress[course.id];
    expect(lessonsDone(course, done)).toBe(1);
    expect(isOpen(course, 1, done)).toBe(true);
    expect(isOpen(course, 2, done)).toBe(false);
    store().leave();
    store().enter(course.id);
    expect(store().active?.lesson.id).toBe(course.lessons[1].id);
  });

  it("limits layers only while a lesson is open", () => {
    expect(store().allowedLayers()).toBeNull();
    store().enter(course.id);
    expect(store().allowedLayers()).toEqual(["Input"]);
  });
});

describe("tasks", () => {
  it("can all be met by building what the course describes", () => {
    let graph = build("Input", "Flatten", "Dense", "Activation", "Dense", "Activation");
    const last = graph.nodes.filter(({ data }) => data.type === "Dense")[1];
    const end = graph.nodes.filter(({ data }) => data.type === "Activation")[1];
    graph = patchLayer(graph, last.id, { params: { units: 10 } });
    graph = patchLayer(graph, end.id, { params: { activation_function: "softmax" } });
    for (const task of course.lessons.flatMap(({ tasks }) => tasks)) {
      expect(isTaskMet(task, graph.nodes, graph.edges), task.title).toBe(true);
    }
    // Enough layers, one of them loose.
    const complete = course.lessons.at(-1)!.tasks.find(({ id }) => id === "complete-connections")!;
    expect(isTaskMet(complete, graph.nodes, graph.edges.slice(1))).toBe(false);
  });
});
