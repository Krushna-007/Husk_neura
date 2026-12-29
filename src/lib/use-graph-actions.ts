// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/**
 * What people can do to the network, shared by the palette, quick add, the
 * stage tools and the settings. Each action is one undo step.
 */
import { useMemo } from "react";
import { useReactFlow, type XYPosition } from "@xyflow/react";

import type { LayerData } from "./dag-parser";
import { useFlowStore } from "./flow-store";
import {
  addLayer,
  connect,
  createLayer,
  createTemplate,
  flowsAcross,
  freeSpot,
  graphBounds,
  insertOnEdge,
  patchLayer,
  tidyGraph,
  type Graph,
} from "./graph-edit";
import type { Project } from "./project-file";
import { note } from "./visits";

const DURATION = 420;
const MAX_ZOOM = 1.1;
/** The smallest zoom at which a card is easy to read. */
const READABLE_ZOOM = 0.85;
/** Room kept free around the network: the status sits at the top, the tools at the bottom. */
const INSET = { top: 88, bottom: 72, side: 32 };

const stageSize = () => document.querySelector(".react-flow")?.getBoundingClientRect();

const currentGraph = (): Graph => {
  const { nodes, edges } = useFlowStore.getState();
  return { nodes, edges };
};

const applyGraph = ({ nodes, edges }: Graph) => {
  const store = useFlowStore.getState();
  store.setNodes(nodes);
  store.setEdges(edges);
};

export function useGraphActions() {
  const flow = useReactFlow();

  return useMemo(() => {
    /** Run once the new layers are drawn and measured. */
    const afterRender = (run: () => void) => window.setTimeout(run, 60);
    /**
     * Fit the network to the stage. When that would make it smaller than
     * `minZoom`, open at the first layers instead.
     */
    const show = (minZoom: number) =>
      afterRender(() => {
        const stage = stageSize();
        const graph = currentGraph();
        if (!stage || graph.nodes.length === 0) return;
        const bounds = graphBounds(graph);
        const room = {
          width: stage.width - INSET.side * 2,
          height: stage.height - INSET.top - INSET.bottom,
        };
        const fit = Math.min(MAX_ZOOM, room.width / bounds.width, room.height / bounds.height);
        const zoom = Math.max(fit, minZoom);
        const spare = Math.max(0, room.height - bounds.height * zoom);
        void flow.setViewport(
          {
            x: stage.width / 2 - (bounds.x + bounds.width / 2) * zoom,
            y: INSET.top + spare / 2 - bounds.y * zoom,
            zoom,
          },
          { duration: DURATION }
        );
      });
    const showAll = () => show(0.2);
    const showStart = () => show(READABLE_ZOOM);

    /** Bring a layer into view, and leave the view alone if it is there. */
    const showLayer = (id: string) =>
      afterRender(() => {
        const node = flow.getInternalNode(id);
        const stage = stageSize();
        if (!node || !stage) return;
        const { x, y } = node.internals.positionAbsolute;
        const width = node.measured.width ?? 0;
        const height = node.measured.height ?? 0;
        const start = flow.flowToScreenPosition({ x, y });
        const end = flow.flowToScreenPosition({ x: x + width, y: y + height });
        const visible =
          start.x > stage.left &&
          end.x < stage.right &&
          start.y > stage.top &&
          end.y < stage.bottom;
        if (!visible) {
          void flow.setCenter(x + width / 2, y + height / 2, {
            zoom: flow.getZoom(),
            duration: DURATION,
          });
        }
      });

    /** Files from when the stage ran left to right get the new layout. */
    const upright = (graph: Graph): Graph =>
      flowsAcross(graph) ? { ...graph, nodes: tidyGraph(graph) } : graph;

    return {
      showAll,

      /** Show the network that was saved in this browser. */
      open() {
        const { setNodesWithoutHistory, clearHistory } = useFlowStore.getState();
        setNodesWithoutHistory(upright(currentGraph()).nodes);
        clearHistory();
        showStart();
      },

      /**
       * Change a layer. While a slider moves the change is a preview; letting
       * go makes it one undo step.
       */
      patch(id: string, patch: Partial<LayerData>, isPreview = false) {
        const store = useFlowStore.getState();
        const { nodes } = patchLayer(currentGraph(), id, patch);
        if (isPreview) store.setNodesWithoutHistory(nodes);
        else store.setNodes(nodes);
      },

      /** A copy of the chosen layers, beside them. */
      duplicate(ids: string[]) {
        const { nodes, copyNodes, pasteNodes } = useFlowStore.getState();
        const chosen = nodes.filter(({ id }) => ids.includes(id));
        if (chosen.length === 0) return;
        const { x, y, width } = graphBounds({ nodes: chosen, edges: [] });
        copyNodes(ids);
        pasteNodes({ x: x + width + 40, y });
      },

      remove(ids: string[]) {
        void flow.deleteElements({ nodes: ids.map((id) => ({ id })) });
      },

      connect(source: string, target: string) {
        applyGraph(connect(currentGraph(), source, target));
      },

      focusLayer(id: string) {
        flow.setNodes((nodes) => nodes.map((n) => ({ ...n, selected: n.id === id })));
        showLayer(id);
      },

      addLayer(type: string, edgeId?: string) {
        const graph = currentGraph();
        const next = edgeId ? insertOnEdge(graph, edgeId, type) : addLayer(graph, type);
        applyGraph(next);
        const added = next.nodes.at(-1);
        if (added) showLayer(added.id);
      },

      dropLayer(type: string, position: XYPosition) {
        useFlowStore.getState().addNode(createLayer(type, position));
      },

      addTemplate(templateId: string, position?: XYPosition) {
        const graph = currentGraph();
        const template = createTemplate(templateId, position ?? freeSpot(graph));
        if (!template) return;
        note("opened template", templateId);
        useFlowStore.getState().addNodesAndEdges(template.nodes, template.edges);
        if (graph.nodes.length === 0) showStart();
        else showAll();
      },

      tidy() {
        const graph = currentGraph();
        applyGraph({ ...graph, nodes: tidyGraph(graph) });
        showAll();
      },

      replace({ training, ...graph }: Project) {
        applyGraph(upright(graph));
        useFlowStore.getState().setTraining(training);
        showStart();
      },

      clear() {
        applyGraph({ nodes: [], edges: [] });
      },
    };
  }, [flow]);
}
