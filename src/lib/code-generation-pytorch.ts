// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/**
 * PyTorch Code Generation System
 * 
 * Generates PyTorch model code from visual neural network graphs.
 * Supports both nn.Sequential for simple chains and custom nn.Module for complex architectures.
 */

import type { LayerObject, DAGResult } from "./dag-parser";
import { getRepeatCount, layerDefinitions } from "./layer-definitions";
import type { PyTorchCodeResult } from "./layer-definitions";
import {
  computePyTorchShapes,
  getInputDims,
  type PyTorchShapeResult,
} from "./shape-computation-pytorch";
import { activationModule, toPyTorchDims } from "./pytorch-helpers";
import { pyTorchTraining } from "./code-generation-training";
import type { Training } from "./training";

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/** One nn module (or stack of repeated modules) ready to be written out. */
interface EmittedLayer {
  layer: LayerObject;
  code: PyTorchCodeResult;
}

/** Layer types on the canvas that have no PyTorch generator yet. */
function getUnsupportedTypes(layers: LayerObject[]): string[] {
  const types = layers
    .map((layer) => layer.type)
    .filter((type) => !layerDefinitions[type]?.generateCode.pytorch);
  return [...new Set(types)];
}

/** Activations that a layer applies itself; recurrent cells have theirs built in. */
const OWN_ACTIVATION = new Set(["LSTM", "GRU", "Activation", "Output"]);

/**
 * Generates the code for one canvas layer, including its activation and any
 * repeats set through the multiplier parameter.
 */
function emitLayer(
  layer: LayerObject,
  shapes: PyTorchShapeResult
): EmittedLayer[] {
  const definition = layerDefinitions[layer.type];
  const generate = definition?.generateCode.pytorch;
  if (!generate) return [];

  const emitted: EmittedLayer[] = [];
  const repeats = getRepeatCount(layer.type, layer.params);
  let dims = getInputDims(layer.id, shapes);

  for (let i = 0; i < repeats; i++) {
    const code = generate({ ...layer.params, _inputDims: dims });
    const varName = i === 0 ? layer.varName : `${layer.varName}_r${i}`;
    const copy = { ...layer, varName };

    // Repeated layers feed each other, so later copies see the new shape.
    if (repeats > 1) {
      const kerasDims = dims.length === 3 ? [dims[1], dims[2], dims[0]] : dims;
      const next = definition.computeShape([kerasDims], layer.params);
      if (next) dims = toPyTorchDims(next);
    }

    const activation = OWN_ACTIVATION.has(layer.type)
      ? null
      : activationModule(layer.params.activation, dimsAfter(layer, dims, shapes));
    if (activation) {
      code.init += `\nself.layer_act = ${activation}`;
      code.forward += "\nx = self.layer_act(x)";
    }
    emitted.push({ layer: copy, code });
  }
  return emitted;
}

/** Only the rank matters to an activation, and it is the layer's output rank. */
function dimsAfter(
  layer: LayerObject,
  fallback: number[],
  shapes: PyTorchShapeResult
): number[] {
  return shapes.outputDims.get(layer.id) ?? fallback;
}

/**
 * nn.Sequential can only express a single chain with one input.
 */
function requiresCustomModule(dagResult: DAGResult): boolean {
  const { edgeMap, orderedNodes } = dagResult;
  const inputCounts = new Map<string, number>();

  for (const targets of edgeMap.values()) {
    if (targets.length > 1) return true;
    for (const target of targets) {
      const count = (inputCounts.get(target) ?? 0) + 1;
      if (count > 1) return true;
      inputCounts.set(target, count);
    }
  }
  return orderedNodes.filter((node) => node.type === "Input").length > 1;
}

/**
 * Generates a valid Python class name from layer types
 */
function generateClassName(layers: LayerObject[]): string {
  if (layers.length === 0) return "Net";
  
  const layerTypes = layers
    .filter(layer => layer.type !== 'Input')
    .map(layer => layer.type)
    .slice(0, 3); // Take first 3 non-input layers
  
  if (layerTypes.length === 0) return "Net";
  
  return layerTypes.join("") + "Net";
}



// ============================================================================
// SEQUENTIAL MODEL GENERATION
// ============================================================================

const MODEL_SUMMARY = [
  "",
  "# Print model architecture",
  "print(model)",
  "",
  "# Model summary",
  "total_params = sum(p.numel() for p in model.parameters())",
  "trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)",
  "print(f'Total parameters: {total_params:,}')",
  "print(f'Trainable parameters: {trainable_params:,}')",
];

/** "# Input shape: ..." comments, one per Input layer. */
function getInputNotes(layers: LayerObject[]): string[] {
  return layers
    .filter((layer) => layer.type === "Input")
    .map((layer) => layerDefinitions.Input.generateCode.pytorch!(layer.params).init);
}

/**
 * Generates PyTorch nn.Sequential model code for simple linear architectures
 */
function generatePyTorchSequential(
  layers: LayerObject[],
  shapes: PyTorchShapeResult
): string {
  const lines: Array<{ text: string; isModule: boolean }> = getInputNotes(layers).map(
    (text) => ({ text, isModule: false })
  );

  for (const layer of layers) {
    if (layer.type === "Input") continue;
    if (!layerDefinitions[layer.type]?.generateCode.pytorch) {
      lines.push({ text: `# TODO: ${layer.type} is not supported yet`, isModule: false });
      continue;
    }
    for (const { code } of emitLayer(layer, shapes)) {
      if (code.note) lines.push({ text: `# ${code.note}`, isModule: false });
      for (const line of code.init.split("\n").filter(Boolean)) {
        lines.push({ text: line.replace(/^self\.\w+ = /, ""), isModule: true });
      }
    }
  }

  return [
    "import torch",
    "import torch.nn as nn",
    "",
    "# Create the model using nn.Sequential",
    "model = nn.Sequential(",
    ...lines.map(({ text, isModule }) => `    ${text}${isModule ? "," : ""}`),
    ")",
    ...MODEL_SUMMARY,
  ].join("\n");
}

// ============================================================================
// CUSTOM MODULE GENERATION
// ============================================================================

/**
 * Generates PyTorch custom nn.Module class for complex architectures
 */
function generatePyTorchModule(
  dagResult: DAGResult,
  shapes: PyTorchShapeResult = computePyTorchShapes(dagResult)
): string {
  const { orderedNodes, edgeMap } = dagResult;
  if (orderedNodes.length === 0) {
    return "# Invalid DAG structure - cannot generate code";
  }

  const className = generateClassName(orderedNodes);
  const isBranched = requiresCustomModule(dagResult);
  const initLines = getInputNotes(orderedNodes);
  const forwardLines: string[] = [];
  const inputArgs: string[] = [];
  /** Python variable holding each layer's output. */
  const outputs = new Map<string, string>();
  const inputCount = orderedNodes.filter((n) => n.type === "Input").length;

  for (const layer of orderedNodes) {
    if (layer.type === "Input") {
      const arg = inputCount === 1 ? "x" : `x_${layer.varName}`;
      inputArgs.push(arg);
      outputs.set(layer.id, arg);
      continue;
    }

    const sources = (shapes.inputs.get(layer.id) ?? []).map(
      (id) => outputs.get(id) ?? "x"
    );
    let current = sources[0] ?? "x";

    if (!layerDefinitions[layer.type]?.generateCode.pytorch) {
      initLines.push(`# TODO: ${layer.type} is not supported yet`);
      forwardLines.push(`# TODO: apply ${layer.type} here`);
      outputs.set(layer.id, current);
      continue;
    }

    // A plain chain can reuse x; branches each need a name of their own so
    // that one path does not overwrite the tensor another path still needs.
    const target = isBranched ? `x_${layer.varName}` : "x";

    for (const { layer: copy, code } of emitLayer(layer, shapes)) {
      const rename = (line: string) =>
        line.replace(/self\.layer(_\w+)?/g, `self.${copy.varName}$1`);

      if (code.note) initLines.push(`# ${code.note}`);
      initLines.push(...code.init.split("\n").filter(Boolean).map(rename));

      for (const line of code.forward.split("\n").filter(Boolean)) {
        const [, left, right] = line.match(/^(x(?:, _)?) = (.*)$/)!;
        const value = rename(right)
          .replace(/\bx\b/g, current)
          .replace(/\binputs\[(\d)\]/g, (_, n) => sources[Number(n)] ?? "x")
          .replace(/\binputs\b/g, `[${sources.join(", ")}]`);
        forwardLines.push(`${left.replace("x", target)} = ${value}`);
        current = target;
      }
    }
    outputs.set(layer.id, current);
  }

  const results = orderedNodes
    .filter((layer) => (edgeMap.get(layer.id) ?? []).length === 0)
    .map((layer) => outputs.get(layer.id)!);

  return [
    "import torch",
    "import torch.nn as nn",
    "",
    `class ${className}(nn.Module):`,
    '    """',
    `    ${className} - Neural Network Architecture`,
    "    Generated by HUSKML",
    '    """',
    "",
    "    def __init__(self):",
    "        super().__init__()",
    "",
    "        # Define layers",
    ...initLines.map((line) => `        ${line}`),
    "",
    `    def forward(self, ${inputArgs.join(", ") || "x"}):`,
    '        """Forward pass through the network"""',
    ...forwardLines.map((line) => `        ${line}`),
    `        return ${results.join(", ")}`,
    "",
    "",
    "# Create the model",
    `model = ${className}()`,
    ...MODEL_SUMMARY,
  ].join("\n");
}

// ============================================================================
// MAIN GENERATION FUNCTION
// ============================================================================

/**
 * Main PyTorch code generation function
 * Uses nn.Sequential when the whole network fits in one, else a custom Module
 */
export function generatePyTorchCode(
  dagResult: DAGResult,
  training?: Training
): string {
  const { orderedNodes } = dagResult;
  if (!dagResult.isValid || orderedNodes.length === 0) {
    return "# Invalid DAG structure - cannot generate PyTorch code";
  }

  const shapes = computePyTorchShapes(dagResult);
  const warnings: string[] = [];

  if (!shapes.isValid) {
    warnings.push("# WARNING: tensor shapes do not line up, so this code will not run yet:");
    warnings.push(...shapes.errors.map(({ message }) => `# - ${message}`));
  }
  const unsupported = getUnsupportedTypes(orderedNodes);
  if (unsupported.length > 0) {
    warnings.push(
      `# WARNING: PyTorch export does not support ${unsupported.join(", ")} yet.`,
      "# The model below is incomplete. Switch to Keras for the full network."
    );
  }

  const needsModule =
    requiresCustomModule(dagResult) ||
    // nn.Sequential has no place for names.
    orderedNodes.some(({ type, name }) => name && type !== "Input") ||
    orderedNodes.some((layer) =>
      emitLayer(layer, shapes).some(({ code }) => code.moduleOnly)
    );
  const code = needsModule
    ? generatePyTorchModule(dagResult, shapes)
    : generatePyTorchSequential(orderedNodes, shapes);

  const complete = [code, ...pyTorchTraining(dagResult, training)].join("\n");
  return warnings.length > 0 ? `${warnings.join("\n")}\n\n${complete}` : complete;
}
