// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/** The stage: the network, top to bottom, with its status and tools. */
import { useCallback, useEffect, useRef, type DragEvent } from "react";
import {
  Background,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeTypes,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { categoryOf } from "../lib/categories";
import { useFlowStore } from "../lib/flow-store";
import { closesLoop } from "../lib/graph-edit";
import { useGraphActions } from "../lib/use-graph-actions";
import { EmptyStage } from "./EmptyStage";
import { LayerEdge } from "./LayerEdge";
import { LayerNode } from "./LayerNode";
import { SelectionBar } from "./SelectionBar";
import { StageStatus } from "./StageStatus";
import { StageTools } from "./StageTools";

const nodeTypes: NodeTypes = { layerNode: LayerNode };
const edgeTypes: EdgeTypes = { smoothstep: LayerEdge };

/** Below this the whole network fits on screen and a map only adds clutter. */
const MINIMAP_FROM = 12;

export function CanvasEditor() {
  const { nodes, edges, onNodesChange, onEdgesChange } = useFlowStore();
  const { screenToFlowPosition, getViewport, setViewport } = useReactFlow();
  const stageRef = useRef<HTMLDivElement>(null);
  const actions = useGraphActions();

  // Opening a panel or resizing the window keeps the same layers in the middle.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let { clientWidth: width, clientHeight: height } = stage;
    const observer = new ResizeObserver(() => {
      const x = (stage.clientWidth - width) / 2;
      const y = (stage.clientHeight - height) / 2;
      ({ clientWidth: width, clientHeight: height } = stage);
      if (x === 0 && y === 0) return;
      const viewport = getViewport();
      void setViewport({ ...viewport, x: viewport.x + x, y: viewport.y + y });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [getViewport, setViewport]);

  const handleDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const layerType = event.dataTransfer.getData("layerType");
    const templateId = event.dataTransfer.getData("templateId");
    if (layerType) actions.dropLayer(layerType, position);
    else if (templateId) actions.addTemplate(templateId, position);
  };

  const isValidConnection = ({ source, target }: Connection | Edge) =>
    !closesLoop(edges, source, target);

  return (
    <div ref={stageRef} className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={({ source, target }) => actions.connect(source, target)}
        isValidConnection={isValidConnection}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={actions.open}
        minZoom={0.2}
        maxZoom={2}
        connectionRadius={36}
        deleteKeyCode={["Delete", "Backspace"]}
        multiSelectionKeyCode={["Control", "Meta"]}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={24} size={1.5} color="var(--color-rule-soft)" />
        {nodes.length >= MINIMAP_FROM && (
          <MiniMap
            position="bottom-right"
            className="max-lg:hidden"
            pannable
            zoomable
            ariaLabel="Map of the network"
            nodeColor={(node) => categoryOf(String(node.data.type)).hue}
            nodeBorderRadius={24}
            style={{ width: 112, height: 168 }}
          />
        )}
      </ReactFlow>
      {nodes.length === 0 ? <EmptyStage /> : <StageStatus />}
      <SelectionBar />
      <StageTools />
    </div>
  );
}
