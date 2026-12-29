// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Keyboard shortcuts. Typing in a field is never taken over. */
import { useEffect } from "react";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** "mod+shift+z" as people see it on their keyboard. */
export const keyLabel = (combo: string) => {
  const parts = combo.split("+").map((part) => {
    if (part === "mod") return isMac ? "⌘" : "Ctrl";
    if (part === "shift") return isMac ? "⇧" : "Shift";
    return part.toUpperCase();
  });
  return parts.join(isMac ? "" : "+");
};

/** Map of "mod+k" style combinations to what they do. */
export function useShortcuts(shortcuts: Record<string, () => void>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      // A dialog keeps the keyboard to itself.
      if (document.querySelector('[role="dialog"]')) return;
      const combo = [
        (event.metaKey || event.ctrlKey) && "mod",
        event.shiftKey && "shift",
        event.key.toLowerCase(),
      ]
        .filter(Boolean)
        .join("+");
      const run = shortcuts[combo];
      if (!run) return;
      event.preventDefault();
      run();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcuts]);
}
