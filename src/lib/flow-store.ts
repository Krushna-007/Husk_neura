// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/**
 * Flow Store - State management for the visual neural network editor
 * 
 * Manages nodes, edges, and undo/redo history for the React Flow canvas.
 * Includes automatic shape validation and error detection.
 */

import { create } from "zustand";
import { addEdge, applyNodeChanges, applyEdgeChanges } from "@xyflow/react";
import type {
  Node,
  Edge,
  NodeChange,
  EdgeChange,
  Connection,
} from "@xyflow/react";
import { parseGraphToDAG } from "./dag-parser";
import { computeShapes } from "./shape-computation";
import { getLayerDefinition } from "./layer-definitions";
import { DEFAULT_TRAINING, type Training } from "./training";

/** One undoable state of the canvas. */
interface Snapshot {
  nodes: Node[];
  edges: Edge[];
  training: Training;
}

/**
 * State interface for the flow editor store
 */
interface FlowState {
  // Current state
  nodes: Node[];
  edges: Edge[];
  training: Training;
  
  // History management
  history: Snapshot[];
  historyIndex: number;

  // Core state operations
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
  setNodesWithoutHistory: (nodes: Node[]) => void;
  setEdgesWithoutHistory: (edges: Edge[]) => void;
  /** A preview shows while a slider moves and is not an undo step. */
  setTraining: (training: Training, isPreview?: boolean) => void;
  
  // React Flow event handlers
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  
  // User actions
  addNode: (node: Node) => void;
  addNodesAndEdges: (newNodes: Node[], newEdges: Edge[]) => void;
  
  // Copy-paste functionality
  copiedNodes: Node[];
  copiedEdges: Edge[];
  copyNodes: (nodeIds: string[]) => void;
  pasteNodes: (position?: { x: number; y: number }) => void;
  canPaste: () => boolean;
  
  // Shape validation
  updateShapeErrors: () => void;
  
  // History operations
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clearHistory: () => void;
  saveToHistory: () => void;
  initializeHistory: () => void;
}

/**
 * Configuration constants for the flow store
 */
const SHAPE_UPDATE_DEBOUNCE_MS = 100;
const DEFAULT_INPUT_SHAPE = "(28, 28, 1)";
const MAX_HISTORY_SIZE = 50;

/**
 * What counts as a change worth undoing. Selection, measured sizes and shape
 * errors are derived or transient, so they are left out of the comparison.
 */
const fingerprint = ({ nodes, edges, training }: Snapshot): string =>
  JSON.stringify([
    nodes.map(({ id, type, position, data }) => [
      id,
      type,
      position.x,
      position.y,
      data.type,
      data.params,
      data.name,
      data.off,
    ]),
    edges.map(({ id, source, target }) => [id, source, target]),
    training,
  ]);

const takeSnapshot = ({ nodes, edges, training }: Snapshot): Snapshot =>
  JSON.parse(
    JSON.stringify({
      nodes: nodes.map((node) => ({ ...node, selected: false, dragging: false })),
      edges: edges.map((edge) => ({ ...edge, selected: false })),
      training,
    })
  );

/**
 * A snapshot ready to go back on the canvas. Layers that are still there keep
 * their measured size; without it React Flow hides their edges to re-measure.
 */
const restoreSnapshot = (snapshot: Snapshot, currentNodes: Node[]): Snapshot => {
  const measured = new Map(currentNodes.map((node) => [node.id, node.measured]));
  return {
    nodes: snapshot.nodes.map((node) => ({
      ...node,
      measured: measured.get(node.id) ?? node.measured,
    })),
    edges: snapshot.edges,
    training: snapshot.training,
  };
};

/**
 * One user action can reach the store as several updates: deleting a layer
 * removes its edges, then the layer. Waiting for the current task to finish
 * records them as a single step.
 */
let isHistoryQueued = false;

const queueHistory = (saveFn: () => void) => {
  if (isHistoryQueued) return;
  isHistoryQueued = true;
  queueMicrotask(() => {
    // An undo in the meantime has already recorded this change.
    if (isHistoryQueued) saveFn();
  });
};

/**
 * Debouncing utility for shape error updates to prevent excessive computation
 */
let shapeUpdateTimeout: NodeJS.Timeout | null = null;

const scheduleShapeUpdate = (updateFn: () => void) => {
  if (shapeUpdateTimeout) {
    clearTimeout(shapeUpdateTimeout);
  }
  shapeUpdateTimeout = setTimeout(() => {
    updateFn();
    shapeUpdateTimeout = null;
  }, SHAPE_UPDATE_DEBOUNCE_MS);
};

/**
 * Helper function to compute input shape from Input node
 */
const getInputShape = (nodes: Node[]): string => {
  const inputNode = nodes.find((node) => node.data.type === "Input");

  if (!inputNode?.data.params) {
    return DEFAULT_INPUT_SHAPE;
  }

  const params = inputNode.data.params as Record<string, unknown>;
  const inputLayerDef = getLayerDefinition("Input");

  if (inputLayerDef) {
    const computedShape = inputLayerDef.computeShape([], params);
    if (computedShape) {
      return `(${computedShape.join(", ")})`;
    }
  }

  // Legacy fallback
  if (params.shape && typeof params.shape === "string") {
    return params.shape;
  }

  return DEFAULT_INPUT_SHAPE;
};

/**
 * Helper function to update nodes with error information
 */
const updateNodesWithErrors = (
  nodes: Node[],
  errorMap: Map<string, string>
): { nodes: Node[]; hasChanges: boolean } => {
  let hasChanges = false;

  const updatedNodes = nodes.map((node) => {
    const hasError = errorMap.has(node.id);
    const errorMessage = errorMap.get(node.id);

    if (
      node.data.hasShapeError !== hasError ||
      node.data.shapeErrorMessage !== errorMessage
    ) {
      hasChanges = true;
      return {
        ...node,
        data: {
          ...node.data,
          hasShapeError: hasError,
          shapeErrorMessage: errorMessage,
        },
      };
    }
    return node;
  });

  return { nodes: updatedNodes, hasChanges };
};

export const useFlowStore = create<FlowState>((set, get) => ({
  // Initial state
  nodes: [],
  edges: [],
  training: DEFAULT_TRAINING,
  history: [{ nodes: [], edges: [], training: DEFAULT_TRAINING }],
  historyIndex: 0,
  
  // Copy-paste state
  copiedNodes: [],
  copiedEdges: [],

  // History management
  // The entry at historyIndex always matches the canvas, so every change is
  // recorded after it is applied.
  saveToHistory: () => {
    isHistoryQueued = false;
    const { history, historyIndex } = get();

    const snapshot = takeSnapshot(get());
    const current = history[historyIndex];
    if (current && fingerprint(current) === fingerprint(snapshot)) return;

    // A new change replaces anything that could have been redone.
    const newHistory = [...history.slice(0, historyIndex + 1), snapshot].slice(
      -MAX_HISTORY_SIZE
    );
    set({ history: newHistory, historyIndex: newHistory.length - 1 });
  },

  // Core state operations
  setNodes: (nodes: Node[]) => {
    set({ nodes });
    queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  setEdges: (edges: Edge[]) => {
    set({ edges });
    queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  setNodesWithoutHistory: (nodes: Node[]) => {
    set({ nodes });
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  setEdgesWithoutHistory: (edges: Edge[]) => {
    set({ edges });
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  setTraining: (training, isPreview = false) => {
    set({ training });
    if (!isPreview) queueHistory(get().saveToHistory);
  },

  // React Flow event handlers
  onNodesChange: (changes: NodeChange[]) => {
    set({
      nodes: applyNodeChanges(changes, get().nodes),
    });

    // Wait for a drag to end; ignore selection and measurement updates.
    const isUndoable = changes.some(
      (change) =>
        change.type === "remove" ||
        change.type === "replace" ||
        (change.type === "position" && !change.dragging)
    );
    if (isUndoable) queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  onEdgesChange: (changes: EdgeChange[]) => {
    set({
      edges: applyEdgeChanges(changes, get().edges),
    });
    if (changes.some((change) => change.type === "remove")) {
      queueHistory(get().saveToHistory);
    }
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  onConnect: (connection: Connection) => {
    const edgeWithType = {
      ...connection,
      type: "smoothstep" as const,
      style: { strokeWidth: 2, stroke: "#6b7280" },
    };

    set({
      edges: addEdge(edgeWithType, get().edges),
    });
    queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  // User actions
  addNode: (node: Node) => {
    set({
      nodes: [...get().nodes, node],
    });
    queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  addNodesAndEdges: (newNodes: Node[], newEdges: Edge[]) => {
    const { nodes, edges } = get();
    set({
      nodes: [...nodes, ...newNodes],
      edges: [...edges, ...newEdges],
    });
    queueHistory(get().saveToHistory);
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  // History operations
  undo: () => {
    get().saveToHistory();
    const { history, historyIndex } = get();
    if (historyIndex > 0) {
      set({
        ...restoreSnapshot(history[historyIndex - 1], get().nodes),
        historyIndex: historyIndex - 1,
      });
      scheduleShapeUpdate(() => get().updateShapeErrors());
    }
  },

  redo: () => {
    get().saveToHistory();
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      set({
        ...restoreSnapshot(history[historyIndex + 1], get().nodes),
        historyIndex: historyIndex + 1,
      });
      scheduleShapeUpdate(() => get().updateShapeErrors());
    }
  },

  canUndo: () => {
    const { historyIndex } = get();
    return historyIndex > 0;
  },

  canRedo: () => {
    const { history, historyIndex } = get();
    return historyIndex < history.length - 1;
  },

  clearHistory: () => {
    set({ history: [takeSnapshot(get())], historyIndex: 0 });
  },

  initializeHistory: () => {
    // Start from the canvas as it is, unless there is history already.
    if (get().history.length === 0) get().clearHistory();
  },

  // Copy-paste functionality
  copyNodes: (nodeIds: string[]) => {
    const { nodes, edges } = get();
    
    // Get the nodes to copy
    const nodesToCopy = nodes.filter(node => nodeIds.includes(node.id));
    
    // Get the edges that connect the copied nodes
    const edgesToCopy = edges.filter(edge => 
      nodeIds.includes(edge.source) && nodeIds.includes(edge.target)
    );
    
    set({ 
      copiedNodes: JSON.parse(JSON.stringify(nodesToCopy)),
      copiedEdges: JSON.parse(JSON.stringify(edgesToCopy))
    });
  },

  pasteNodes: (position?: { x: number; y: number }) => {
    const { copiedNodes, copiedEdges, nodes } = get();
    
    if (copiedNodes.length === 0) return;
    
    const timestamp = Date.now();
    const nodeIdMap = new Map<string, string>();
    
    // Calculate paste position
    const pastePosition = position || { x: 50, y: 50 };
    
    // Find the bounds of the copied nodes to determine offset
    let minX = Number.MAX_SAFE_INTEGER;
    let minY = Number.MAX_SAFE_INTEGER;
    
    copiedNodes.forEach(node => {
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
    });
    
    // Create new nodes with unique IDs and adjusted positions
    const newNodes: Node[] = copiedNodes.map((node) => {
      const nodeData = node.data as { type: string; params: Record<string, unknown> };
      const newId = `${nodeData.type.toLowerCase()}-${timestamp}-${Math.random()
        .toString(36)
        .substr(2, 9)}`;
      nodeIdMap.set(node.id, newId);
      
      return {
        ...node,
        id: newId,
        position: {
          x: pastePosition.x + (node.position.x - minX),
          y: pastePosition.y + (node.position.y - minY),
        },
        selected: true,
      };
    });
    
    // Create new edges with updated node IDs
    const newEdges = copiedEdges
      .map((edge) => {
        const sourceId = nodeIdMap.get(edge.source);
        const targetId = nodeIdMap.get(edge.target);
        
        if (!sourceId || !targetId) return null;
        
        return {
          ...edge,
          id: `${sourceId}-${targetId}`,
          source: sourceId,
          target: targetId,
        };
      })
      .filter((edge): edge is NonNullable<typeof edge> => edge !== null);
    
    // Deselect all existing nodes first
    const updatedExistingNodes = nodes.map(node => ({ ...node, selected: false }));
    
    // Add the pasted nodes and edges
    set({ nodes: [...updatedExistingNodes, ...newNodes] });
    
    // Add edges if any
    if (newEdges.length > 0) {
      set({ edges: [...get().edges, ...newEdges] });
    }
    queueHistory(get().saveToHistory);
    
    scheduleShapeUpdate(() => get().updateShapeErrors());
  },

  canPaste: () => {
    const { copiedNodes } = get();
    return copiedNodes.length > 0;
  },

  // Shape validation
  updateShapeErrors: () => {
    const { nodes, edges } = get();

    // Early return if no nodes to process
    if (nodes.length === 0) {
      return;
    }

    try {
      const inputShape = getInputShape(nodes);
      const dagResult = parseGraphToDAG(nodes, edges);

      if (!dagResult.isValid) {
        // For DAG errors, mark all nodes as having graph-level errors
        const errorMap = new Map<string, string>();
        const firstError = dagResult.errors[0] || "Invalid graph structure";

        // Apply error to all nodes for visibility
        nodes.forEach((node: Node) => {
          errorMap.set(node.id, firstError);
        });

        const { nodes: updatedNodes, hasChanges } = updateNodesWithErrors(
          nodes,
          errorMap
        );
        if (hasChanges) {
          // Update nodes without triggering history save
          set((state) => ({ ...state, nodes: updatedNodes }));
        }
        return;
      }

      // Compute shapes for each node
      const { errors } = computeShapes(dagResult, inputShape);
      const errorMap = new Map<string, string>();

      errors.forEach((error) => {
        errorMap.set(error.nodeId, error.message);
      });

      const { nodes: updatedNodes, hasChanges } = updateNodesWithErrors(
        nodes,
        errorMap
      );
      if (hasChanges) {
        // Update nodes without triggering history save
        set((state) => ({ ...state, nodes: updatedNodes }));
      }
    } catch (error) {
      // Log shape computation errors for debugging
      console.warn(
        "Shape computation failed:",
        error instanceof Error ? error.message : "Unknown error"
      );
    }
  },
}));
