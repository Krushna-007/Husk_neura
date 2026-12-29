// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * Reading and writing projects: the JSON file people share, the link that
 * carries a whole network, and the copies kept in this browser.
 */
import type { Edge, Node } from "@xyflow/react";

import { useFlowStore } from "./flow-store";
import { getLayerDefinition } from "./layer-definitions";
import { readTraining, type Training } from "./training";

const VERSION = "1.1.0";
const SAVE_DELAY_MS = 400;

/** Where the playground's network is kept. Courses keep their own beside it. */
export const PLAYGROUND = "huskml_project";

export interface Project {
  nodes: Node[];
  edges: Edge[];
  training: Training;
}

export function serializeProject({ nodes, edges, training }: Project): string {
  const metadata = { exportedAt: new Date().toISOString(), version: VERSION };
  return JSON.stringify({ nodes, edges, training, metadata }, null, 2);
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
    training: readTraining(data.training),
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

/* -------------------------------------------------------------------- links */

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const result = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(result).arrayBuffer());
}

/** The whole network as text short enough for a link. Nothing is uploaded. */
export async function packProject({ nodes, edges, training }: Project): Promise<string> {
  const short = {
    nodes: nodes.map(({ id, type, position, data: { type: layer, params, name, off } }) => ({
      id,
      type,
      position,
      data: { type: layer, params, name, off },
    })),
    edges: edges.map(({ id, source, target, type }) => ({ id, source, target, type })),
    training,
  };
  const bytes = await through(
    new TextEncoder().encode(JSON.stringify(short)),
    new CompressionStream("deflate-raw")
  );
  const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  return text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function unpackProject(text: string): Promise<Project> {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = await through(bytes, new DecompressionStream("deflate-raw"));
    return parseProject(new TextDecoder().decode(json));
  } catch {
    throw new Error("This link is damaged or was cut short. Ask for it again.");
  }
}

/* --------------------------------------------------------------- this browser */

let workspace = PLAYGROUND;
let timer: number | undefined;

function save() {
  window.clearTimeout(timer);
  timer = undefined;
  const { nodes, edges, training } = useFlowStore.getState();
  try {
    localStorage.setItem(workspace, JSON.stringify({ nodes, edges, training }));
  } catch (error) {
    console.warn("The project could not be saved in this browser:", error);
  }
}

/** What is saved under a key, or null when there is nothing usable. */
export function savedProject(key: string): Project | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? parseProject(saved) : null;
  } catch (error) {
    console.warn("The saved project could not be opened:", error);
    return null;
  }
}

function load(key: string) {
  const empty = { nodes: [], edges: [], training: readTraining(null) };
  useFlowStore.setState(savedProject(key) ?? empty);
  useFlowStore.getState().clearHistory();
}

/** Put the current network away and take out another one. */
export function openWorkspace(key: string) {
  if (key === workspace) return;
  save();
  workspace = key;
  load(key);
}

/** Bring back the last project, then keep it saved as it changes. */
export function startAutosave() {
  load(workspace);
  useFlowStore.subscribe((state, previous) => {
    if (
      state.nodes === previous.nodes &&
      state.edges === previous.edges &&
      state.training === previous.training
    ) {
      return;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(save, SAVE_DELAY_MS);
  });
  // Only what is still waiting: another tab may have saved since.
  window.addEventListener("pagehide", () => timer !== undefined && save());
}
