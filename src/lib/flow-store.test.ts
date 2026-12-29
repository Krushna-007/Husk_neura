// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
import type { Node } from "@xyflow/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useFlowStore } from "./flow-store";

const store = () => useFlowStore.getState();
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));
const counts = () => [store().nodes.length, store().edges.length];
const node = (id: string, params = {}): Node => ({
  id,
  type: "layerNode",
  position: { x: 0, y: 0 },
  data: { type: "Dense", params },
});

async function addChain() {
  store().addNodesAndEdges(
    [node("a"), node("b"), node("c")],
    [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" },
    ]
  );
  await settle();
}

/** React Flow reports a delete as edge removals followed by the node. */
async function deleteMiddle() {
  store().onEdgesChange([
    { type: "remove", id: "ab" },
    { type: "remove", id: "bc" },
  ]);
  store().onNodesChange([{ type: "remove", id: "b" }]);
  await settle();
}

describe("undo and redo", () => {
  beforeEach(async () => {
    useFlowStore.setState({ nodes: [], edges: [] });
    store().clearHistory();
    await settle();
  });

  it("treats deleting a connected layer as one step", async () => {
    await addChain();
    await deleteMiddle();
    expect(counts()).toEqual([2, 0]);
    store().undo();
    expect(counts()).toEqual([3, 2]);
    store().redo();
    expect(counts()).toEqual([2, 0]);
  });

  it("brings everything back after Clear All", async () => {
    await addChain();
    store().setNodes([]);
    store().setEdges([]);
    await settle();
    store().undo();
    expect(counts()).toEqual([3, 2]);
    store().redo();
    expect(counts()).toEqual([0, 0]);
  });

  it("undoes a connection and a parameter edit", async () => {
    store().addNodesAndEdges([node("a", { units: 8 }), node("b")], []);
    await settle();
    store().onConnect({ source: "a", target: "b", sourceHandle: null, targetHandle: null });
    await settle();
    store().onNodesChange([{ type: "replace", id: "a", item: node("a", { units: 64 }) }]);
    await settle();

    store().undo();
    expect(store().nodes[0].data.params).toEqual({ units: 8 });
    expect(store().edges).toHaveLength(1);
    store().undo();
    expect(store().edges).toHaveLength(0);
  });

  it("keeps the measured size of layers that stay on the canvas", async () => {
    await addChain();
    store().onNodesChange([
      { type: "dimensions", id: "a", dimensions: { width: 160, height: 40 } },
    ]);
    await deleteMiddle();
    store().undo();
    expect(store().nodes[0].measured).toEqual({ width: 160, height: 40 });
  });

  it("does not record clicks and selection", async () => {
    await addChain();
    const { historyIndex } = store();
    store().onNodesChange([
      { type: "select", id: "a", selected: true },
      { type: "position", id: "a", position: { x: 0, y: 0 }, dragging: false },
    ]);
    await settle();
    expect(store().historyIndex).toBe(historyIndex);
  });

  it("undoes a change made in the same tick", async () => {
    await addChain();
    store().addNode(node("d"));
    store().undo();
    await settle();
    expect(counts()).toEqual([3, 2]);
    expect(store().canRedo()).toBe(true);
  });

  it("drops redo steps after a new change and caps the history", async () => {
    await addChain();
    store().undo();
    for (let i = 0; i < 60; i++) {
      store().addNode(node(`n${i}`));
      await settle();
    }
    expect(store().canRedo()).toBe(false);
    expect(store().history).toHaveLength(50);
    store().undo();
    expect(store().nodes).toHaveLength(59);
  });
});
