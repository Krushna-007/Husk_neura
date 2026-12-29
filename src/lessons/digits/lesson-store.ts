// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Answers given in the digits lesson, kept so it can be picked up later. */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LessonState {
  /** Step number to the option chosen last. */
  answers: Record<number, number>;
  lastStep: number;
  answer: (step: number, option: number) => void;
  visit: (step: number) => void;
}

export const useLessonStore = create<LessonState>()(
  persist(
    (set) => ({
      answers: {},
      lastStep: 1,
      answer: (step, option) => set(({ answers }) => ({ answers: { ...answers, [step]: option } })),
      visit: (lastStep) => set({ lastStep }),
    }),
    { name: "neura_digits_lesson" }
  )
);
