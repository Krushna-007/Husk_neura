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

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface PyTorchCodeOptions {
  className?: string;
  includeTraining?: boolean;
  optimizerType?: 'adam' | 'sgd' | 'rmsprop';
  lossFunction?: 'crossentropy' | 'mse' | 'bce';
}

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
export function requiresCustomModule(dagResult: DAGResult): boolean {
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
export function generatePyTorchSequential(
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
export function generatePyTorchModule(
  dagResult: DAGResult,
  options: PyTorchCodeOptions = {},
  shapes: PyTorchShapeResult = computePyTorchShapes(dagResult)
): string {
  const { orderedNodes, edgeMap } = dagResult;
  if (orderedNodes.length === 0) {
    return "# Invalid DAG structure - cannot generate code";
  }

  const className = options.className || generateClassName(orderedNodes);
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
  options: PyTorchCodeOptions = {}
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
    orderedNodes.some((layer) =>
      emitLayer(layer, shapes).some(({ code }) => code.moduleOnly)
    );
  const code = needsModule
    ? generatePyTorchModule(dagResult, options, shapes)
    : generatePyTorchSequential(orderedNodes, shapes);

  return warnings.length > 0 ? `${warnings.join("\n")}\n\n${code}` : code;
}

// ============================================================================
// TRAINING CODE GENERATION
// ============================================================================

/**
 * Generates PyTorch training loop template with best practices
 */
export function generatePyTorchTrainingCode(
  modelCode: string,
  options: PyTorchCodeOptions = {}
): string {
  const optimizer = options.optimizerType || 'adam';
  const lossFunction = options.lossFunction || 'crossentropy';

  const trainingTemplate = [
    "",
    "import torch.optim as optim",
    "",
    "# ============================================================================",
    "# TRAINING SETUP",
    "# ============================================================================",
    "",
    "# Device configuration",
    "device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')",
    "model = model.to(device)",
    "print(f'Using device: {device}')",
    "",
    "# Optimizer setup",
  ];

  switch (optimizer) {
    case 'adam':
      trainingTemplate.push("optimizer = optim.Adam(model.parameters(), lr=0.001, weight_decay=1e-4)");
      break;
    case 'sgd':
      trainingTemplate.push("optimizer = optim.SGD(model.parameters(), lr=0.01, momentum=0.9, weight_decay=1e-4)");
      break;
    case 'rmsprop':
      trainingTemplate.push("optimizer = optim.RMSprop(model.parameters(), lr=0.001, weight_decay=1e-4)");
      break;
    default:
      trainingTemplate.push("optimizer = optim.Adam(model.parameters(), lr=0.001, weight_decay=1e-4)");
  }

  trainingTemplate.push("", "# Loss function");

  switch (lossFunction) {
    case 'crossentropy':
      trainingTemplate.push("criterion = nn.CrossEntropyLoss()");
      break;
    case 'mse':
      trainingTemplate.push("criterion = nn.MSELoss()");
      break;
    case 'bce':
      trainingTemplate.push("criterion = nn.BCEWithLogitsLoss()  # More numerically stable than BCELoss");
      break;
    default:
      trainingTemplate.push("criterion = nn.CrossEntropyLoss()");
  }

  trainingTemplate.push(
    "",
    "# Learning rate scheduler (optional)",
    "scheduler = optim.lr_scheduler.StepLR(optimizer, step_size=10, gamma=0.1)",
    "",
    "",
    "# ============================================================================",
    "# TRAINING FUNCTIONS",
    "# ============================================================================",
    "",
    "def train_epoch(model, train_loader, criterion, optimizer, device):",
    '    """Train for one epoch"""',
    "    model.train()",
    "    running_loss = 0.0",
    "    correct = 0",
    "    total = 0",
    "    ",
    "    for batch_idx, (data, target) in enumerate(train_loader):",
    "        data, target = data.to(device), target.to(device)",
    "        ",
    "        # Zero gradients",
    "        optimizer.zero_grad()",
    "        ",
    "        # Forward pass",
    "        output = model(data)",
    "        loss = criterion(output, target)",
    "        ",
    "        # Backward pass",
    "        loss.backward()",
    "        optimizer.step()",
    "        ",
    "        # Statistics",
    "        running_loss += loss.item()",
    "        if len(output.shape) > 1 and output.shape[1] > 1:  # Classification",
    "            _, predicted = torch.max(output.data, 1)",
    "            total += target.size(0)",
    "            correct += (predicted == target).sum().item()",
    "    ",
    "    avg_loss = running_loss / len(train_loader)",
    "    accuracy = 100 * correct / total if total > 0 else 0",
    "    return avg_loss, accuracy",
    "",
    "",
    "def validate(model, val_loader, criterion, device):",
    '    """Validate the model"""',
    "    model.eval()",
    "    val_loss = 0.0",
    "    correct = 0",
    "    total = 0",
    "    ",
    "    with torch.no_grad():",
    "        for data, target in val_loader:",
    "            data, target = data.to(device), target.to(device)",
    "            output = model(data)",
    "            val_loss += criterion(output, target).item()",
    "            ",
    "            if len(output.shape) > 1 and output.shape[1] > 1:  # Classification",
    "                _, predicted = torch.max(output.data, 1)",
    "                total += target.size(0)",
    "                correct += (predicted == target).sum().item()",
    "    ",
    "    avg_loss = val_loss / len(val_loader)",
    "    accuracy = 100 * correct / total if total > 0 else 0",
    "    return avg_loss, accuracy",
    "",
    "",
    "def train_model(model, train_loader, val_loader=None, num_epochs=25, save_path='best_model.pth'):",
    '    """Complete training loop with validation and model saving"""',
    "    best_val_loss = float('inf')",
    "    train_losses = []",
    "    val_losses = []",
    "    ",
    "    print(f'Starting training for {num_epochs} epochs...')",
    "    print('-' * 60)",
    "    ",
    "    for epoch in range(num_epochs):",
    "        # Training",
    "        train_loss, train_acc = train_epoch(model, train_loader, criterion, optimizer, device)",
    "        train_losses.append(train_loss)",
    "        ",
    "        # Validation",
    "        if val_loader is not None:",
    "            val_loss, val_acc = validate(model, val_loader, criterion, device)",
    "            val_losses.append(val_loss)",
    "            ",
    "            print(f'Epoch [{epoch+1:3d}/{num_epochs}] | '",
    "                  f'Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.2f}% | '",
    "                  f'Val Loss: {val_loss:.4f} | Val Acc: {val_acc:.2f}%')",
    "            ",
    "            # Save best model",
    "            if val_loss < best_val_loss:",
    "                best_val_loss = val_loss",
    "                torch.save({",
    "                    'epoch': epoch,",
    "                    'model_state_dict': model.state_dict(),",
    "                    'optimizer_state_dict': optimizer.state_dict(),",
    "                    'loss': val_loss,",
    "                }, save_path)",
    "                print(f'    → New best model saved! (Val Loss: {val_loss:.4f})')",
    "        else:",
    "            print(f'Epoch [{epoch+1:3d}/{num_epochs}] | Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.2f}%')",
    "        ",
    "        # Learning rate scheduling",
    "        scheduler.step()",
    "        ",
    "        # Early stopping (optional)",
    "        # if epoch > 10 and val_loss > best_val_loss * 1.1:",
    "        #     print('Early stopping triggered')",
    "        #     break",
    "    ",
    "    print('-' * 60)",
    "    print('Training completed!')",
    "    return train_losses, val_losses",
    "",
    "",
    "# ============================================================================",
    "# USAGE EXAMPLE",
    "# ============================================================================",
    "",
    "# Uncomment and modify the following to start training:",
    "# ",
    "# # Create your data loaders",
    "# # train_loader = DataLoader(train_dataset, batch_size=32, shuffle=True)",
    "# # val_loader = DataLoader(val_dataset, batch_size=32, shuffle=False)",
    "# ",
    "# # Start training",
    "# train_losses, val_losses = train_model(",
    "# ",
    "#     model=model,",
    "#     train_loader=train_loader,",
    "#     val_loader=val_loader,",
    "#     num_epochs=25,",
    "#     save_path='best_model.pth'",
    "# )",
    "",
    "# # Load the best model for inference",
    "# checkpoint = torch.load('best_model.pth')",
    "# model.load_state_dict(checkpoint['model_state_dict'])",
    "# model.eval()"
  );

  return modelCode + "\n" + trainingTemplate.join("\n");
}