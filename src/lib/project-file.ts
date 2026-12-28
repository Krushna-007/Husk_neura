/**
 * Reading and writing projects: the JSON file people share, and the copy kept
 * in this browser so a reload never loses work.
 */
import type { Edge, Node } from "@xyflow/react";

import { useFlowStore } from "./flow-store";
import { getLayerDefinition } from "./layer-definitions";

const VERSION = "1.0.0";
const STORAGE_KEY = "huskml_project";
const SAVE_DELAY_MS = 400;

interface Project {
  nodes: Node[];
  edges: Edge[];
}

export function serializeProject({ nodes, edges }: Project): string {
  const metadata = { exportedAt: new Date().toISOString(), version: VERSION };
  return JSON.stringify({ nodes, edges, metadata }, null, 2);
}

/** Throws an Error whose message can be shown to the user. */
export function parseProject(text: string): Project {
  let data: Partial<Project> | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON. Choose a file made with Export.");
  }
  if (!Array.isArray(data?.nodes) || !Array.isArray(data?.edges)) {
    throw new Error("This file has no layers and connections in it. Choose a file made with Export.");
  }
  for (const node of data.nodes) {
    const type = (node?.data as { type?: string } | undefined)?.type;
    if (!type || !getLayerDefinition(type) || !node.id || !node.position) {
      throw new Error(`This file has a layer Neura does not know: ${type ?? "unnamed"}.`);
    }
  }
  const ids = new Set(data.nodes.map(({ id }) => id));
  return {
    nodes: data.nodes,
    edges: data.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
  };
}

export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Bring back the last project, then keep it saved as it changes. */
export function startAutosave() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      useFlowStore.setState(parseProject(saved));
      useFlowStore.getState().clearHistory();
    }
  } catch (error) {
    console.warn("The saved project could not be opened:", error);
  }

  const save = () => {
    const { nodes, edges } = useFlowStore.getState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges }));
    } catch (error) {
      console.warn("The project could not be saved in this browser:", error);
    }
  };
  let timer: number | undefined;
  useFlowStore.subscribe((state, previous) => {
    if (state.nodes === previous.nodes && state.edges === previous.edges) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(save, SAVE_DELAY_MS);
  });
  window.addEventListener("pagehide", save);
}
