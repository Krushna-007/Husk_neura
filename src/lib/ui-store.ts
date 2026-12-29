// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** What the editor is showing. Nothing here is part of the project. */
import { create } from "zustand";

/** Below these the panels lie over the stage, so they start closed. */
const narrow = window.matchMedia("(max-width: 1099px)");
const small = window.matchMedia("(max-width: 767px)");

interface UiState {
  paletteOpen: boolean;
  panelOpen: boolean;
  /** Open quick add, optionally to insert on a connection. */
  quickAdd: { edgeId?: string } | null;
  togglePalette: () => void;
  togglePanel: () => void;
  openQuickAdd: (edgeId?: string) => void;
  closeQuickAdd: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  paletteOpen: !small.matches,
  panelOpen: !narrow.matches,
  quickAdd: null,

  // On a small screen one panel makes room for the other.
  togglePalette: () =>
    set(({ paletteOpen, panelOpen }) => ({ paletteOpen: !paletteOpen, panelOpen: panelOpen && !small.matches })),
  togglePanel: () =>
    set(({ paletteOpen, panelOpen }) => ({ panelOpen: !panelOpen, paletteOpen: paletteOpen && !small.matches })),
  openQuickAdd: (edgeId) => set({ quickAdd: { edgeId } }),
  closeQuickAdd: () => set({ quickAdd: null }),
}));

narrow.addEventListener("change", ({ matches }) => useUiStore.setState({ panelOpen: !matches }));
small.addEventListener("change", ({ matches }) => useUiStore.setState({ paletteOpen: !matches }));
