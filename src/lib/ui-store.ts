/** What the interface is showing. Nothing here is part of the project. */
import { create } from "zustand";

/** Below this the code panel lies over the stage, so it starts closed. */
const narrow = window.matchMedia("(max-width: 1023px)");

interface UiState {
  libraryOpen: boolean;
  outputOpen: boolean;
  /** The sample digit sent through the network. */
  digit: number;
  /** Open quick add, optionally to insert on a connection. */
  quickAdd: { edgeId?: string } | null;
  setDigit: (digit: number) => void;
  toggleLibrary: () => void;
  toggleOutput: () => void;
  openQuickAdd: (edgeId?: string) => void;
  closeQuickAdd: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  libraryOpen: true,
  outputOpen: !narrow.matches,
  digit: 3,
  quickAdd: null,

  setDigit: (digit) => set({ digit }),
  toggleLibrary: () => set(({ libraryOpen }) => ({ libraryOpen: !libraryOpen })),
  toggleOutput: () => set(({ outputOpen }) => ({ outputOpen: !outputOpen })),
  openQuickAdd: (edgeId) => set({ quickAdd: { edgeId } }),
  closeQuickAdd: () => set({ quickAdd: null }),
}));

narrow.addEventListener("change", ({ matches }) => useUiStore.setState({ outputOpen: !matches }));
