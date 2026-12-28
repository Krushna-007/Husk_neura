/** The stage: the network, left to right, with its status and tools. */
import { useCallback, useEffect, useRef, type DragEvent } from "react";
import {
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeTypes,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { useFlowStore } from "../lib/flow-store";
import { closesLoop } from "../lib/graph-edit";
import { useGraphActions } from "../lib/use-graph-actions";
import { DeletableEdge } from "./DeletableEdge";
import { EmptyStage } from "./EmptyStage";
import { LayerBar } from "./LayerBar";
import { LayerNode } from "./LayerNode";
import { StageStatus } from "./StageStatus";
import { StageTools } from "./StageTools";

const nodeTypes: NodeTypes = { layerNode: LayerNode };
const edgeTypes: EdgeTypes = { smoothstep: DeletableEdge };

/** Below this the whole network fits on screen and a map only adds clutter. */
const MINIMAP_FROM = 12;

export function CanvasEditor() {
  const { nodes, edges, onNodesChange } = useFlowStore();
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
        onEdgesChange={actions.changeEdges}
        onConnect={({ source, target }) => actions.connect(source, target)}
        isValidConnection={isValidConnection}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={actions.open}
        minZoom={0.2}
        connectionRadius={36}
        deleteKeyCode={["Delete", "Backspace"]}
        multiSelectionKeyCode={["Control", "Meta"]}
        proOptions={{ hideAttribution: true }}
      >
        {nodes.length >= MINIMAP_FROM && (
          <MiniMap
            position="top-right"
            className="!mt-14 max-sm:hidden"
            pannable
            zoomable
            ariaLabel="Map of the network"
            nodeColor="var(--color-ink-faint)"
            style={{ width: 176, height: 72 }}
          />
        )}
      </ReactFlow>
      {nodes.length === 0 ? <EmptyStage /> : <StageStatus />}
      <StageTools />
      <LayerBar />
    </div>
  );
}
