// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The part of the code that trains the network, for Keras and for PyTorch. */
import type { DAGResult, LayerObject } from "./dag-parser";
import { DEFAULT_TRAINING, type Loss, type Optimizer, type Training } from "./training";

type Goal = "multiclass" | "binary" | "multilabel" | "regression";
type ChosenLoss = Exclude<Loss, "auto">;

/** What the network predicts, from its last layer. */
function goalOf({ type, params }: LayerObject): Goal {
  if (type === "Output") {
    const given = String(params.outputType);
    return given === "binary" || given === "multilabel" || given === "regression" ? given : "multiclass";
  }
  switch (endingOf({ type, params })) {
    case "softmax":
      return "multiclass";
    case "sigmoid":
      return Number(params.units) === 1 ? "binary" : "multilabel";
    default:
      return "regression";
  }
}

/** The activation a network without an Output layer ends with. */
const endingOf = ({ params }: Pick<LayerObject, "type" | "params">) =>
  String(params.activation_function ?? params.activation ?? "linear");

const LOSS_FOR: Record<Goal, ChosenLoss> = {
  multiclass: "categorical",
  binary: "binary",
  multilabel: "binary",
  regression: "mse",
};

const lossOf = (layer: LayerObject, { loss }: Training): ChosenLoss =>
  loss === "auto" ? LOSS_FOR[goalOf(layer)] : loss;

const isPatient = ({ patience, validation }: Training) => patience > 0 && validation > 0;

/** 0.00001 rather than 1e-5, which reads better in code. */
const decimal = (value: number) =>
  Number.isInteger(value) ? value.toFixed(1) : value.toFixed(8).replace(/0+$/, "");

const list = (items: string[]) => (items.length === 1 ? items[0] : `[${items.join(", ")}]`);

const LABELS: Record<ChosenLoss, string> = {
  categorical: "one-hot rows",
  sparse: "class numbers",
  binary: "zeros and ones",
  mse: "numbers",
  mae: "numbers",
  huber: "numbers",
};

/** What y has to look like, said once in the generated function. */
const labelsNote = (losses: ChosenLoss[]) =>
  `Labels: ${[...new Set(losses.map((loss) => LABELS[loss]))].join(", then ")}.`;

/* -------------------------------------------------------------------- Keras */

const KERAS_OPTIMIZERS: Record<Optimizer, string> = {
  adam: "Adam",
  adamw: "AdamW",
  sgd: "SGD",
  rmsprop: "RMSprop",
};

const KERAS_LOSSES: Record<ChosenLoss, string> = {
  categorical: "'categorical_crossentropy'",
  sparse: "'sparse_categorical_crossentropy'",
  binary: "'binary_crossentropy'",
  mse: "'mse'",
  mae: "'mae'",
  huber: "'huber'",
};

const KERAS_METRICS: Record<Goal, string> = {
  multiclass: "['accuracy']",
  binary: "['accuracy']",
  multilabel: "['binary_accuracy']",
  regression: "['mae']",
};

/** Several outputs get one loss and metric each. */
export function kerasTraining(outputs: LayerObject[], training: Training = DEFAULT_TRAINING): string[] {
  const { optimizer, learningRate, momentum, weightDecay, epochs, batchSize, validation, patience } = training;
  const losses = outputs.map((layer) => lossOf(layer, training));
  const settings = [
    `learning_rate=${decimal(learningRate)}`,
    ...(optimizer === "sgd" && momentum > 0 ? [`momentum=${decimal(momentum)}`] : []),
    // AdamW decays by default, so its zero has to be said out loud.
    ...(weightDecay > 0 || optimizer === "adamw" ? [`weight_decay=${decimal(weightDecay)}`] : []),
  ];

  return [
    "",
    "# Compile the model",
    "model.compile(",
    `    optimizer=tf.keras.optimizers.${KERAS_OPTIMIZERS[optimizer]}(${settings.join(", ")}),`,
    `    loss=${list(losses.map((loss) => KERAS_LOSSES[loss]))},`,
    `    metrics=${list(outputs.map((layer) => KERAS_METRICS[goalOf(layer)]))}`,
    ")",
    "",
    "# Display model summary",
    "model.summary()",
    "",
    "",
    "def train(x, y):",
    `    """${labelsNote(losses)}"""`,
    ...(isPatient(training)
      ? [
          "    stop = tf.keras.callbacks.EarlyStopping(",
          `        patience=${patience}, restore_best_weights=True`,
          "    )",
        ]
      : []),
    "    return model.fit(",
    "        x, y,",
    `        epochs=${epochs},`,
    `        batch_size=${batchSize},`,
    ...(validation > 0 ? [`        validation_split=${decimal(validation)},`] : []),
    ...(isPatient(training) ? ["        callbacks=[stop],"] : []),
    "    )",
  ];
}

/* ------------------------------------------------------------------ PyTorch */

const TORCH_OPTIMIZERS: Record<Optimizer, string> = {
  adam: "Adam",
  adamw: "AdamW",
  sgd: "SGD",
  rmsprop: "RMSprop",
};

/** An Output layer returns raw scores. Other endings may already be squashed. */
function torchLoss(layer: LayerObject, loss: ChosenLoss): string {
  const ending = layer.type === "Output" ? "linear" : endingOf(layer);
  switch (loss) {
    case "categorical":
      return ending === "softmax"
        ? "lambda out, y: -(y * torch.log(out + 1e-9)).sum(-1).mean()"
        : "nn.CrossEntropyLoss()";
    case "sparse":
      return ending === "softmax"
        ? "lambda out, y: nn.functional.nll_loss(torch.log(out + 1e-9), y)"
        : "nn.CrossEntropyLoss()";
    case "binary":
      return ending === "sigmoid" || ending === "softmax" ? "nn.BCELoss()" : "nn.BCEWithLogitsLoss()";
    case "mse":
      return "nn.MSELoss()";
    case "mae":
      return "nn.L1Loss()";
    case "huber":
      return "nn.HuberLoss()";
  }
}

/** The layers the model returns, in the order it returns them. */
export const outputsOf = ({ orderedNodes, edgeMap }: DAGResult): LayerObject[] =>
  orderedNodes.filter(({ id }) => (edgeMap.get(id) ?? []).length === 0);

export function pyTorchTraining(dag: DAGResult, training: Training = DEFAULT_TRAINING): string[] {
  const { optimizer, learningRate, momentum, weightDecay, epochs, batchSize, validation, patience } = training;
  const outputs = outputsOf(dag);
  const losses = outputs.map((layer) => lossOf(layer, training));
  const functions = outputs.map((layer, i) => torchLoss(layer, losses[i]));
  const inputs = Math.max(1, dag.orderedNodes.filter(({ type }) => type === "Input").length);
  const isPlain = inputs === 1 && outputs.length === 1;
  const settings = [
    "model.parameters()",
    `lr=${decimal(learningRate)}`,
    ...(optimizer === "sgd" && momentum > 0 ? [`momentum=${decimal(momentum)}`] : []),
    ...(weightDecay > 0 || optimizer === "adamw" ? [`weight_decay=${decimal(weightDecay)}`] : []),
  ];

  const step = isPlain
    ? ["    x, y = batch", "    return loss_fn(model(x), y)"]
    : [
        `    x, y = batch[:${inputs}], batch[${inputs}:]`,
        "    out = model(*x)",
        ...(outputs.length === 1
          ? ["    return loss_fn(out, y[0])"]
          : ["    return sum(fn(o, t) for fn, o, t in zip(loss_fns, out, y))"]),
      ];

  const hasCheck = validation > 0;
  return [
    "",
    "",
    "from torch.utils.data import DataLoader, TensorDataset, random_split",
    "",
    `optimizer = torch.optim.${TORCH_OPTIMIZERS[optimizer]}(${settings.join(", ")})`,
    outputs.length === 1 ? `loss_fn = ${functions[0]}` : `loss_fns = [${functions.join(", ")}]`,
    "",
    "",
    "def batch_loss(batch):",
    ...step,
    "",
    "",
    isPlain ? "def train(x, y):" : "def train(*tensors):",
    isPlain
      ? `    """${labelsNote(losses)}"""`
      : `    """Give the inputs first, then the labels. ${labelsNote(losses)}"""`,
    `    data = TensorDataset(${isPlain ? "x, y" : "*tensors"})`,
    ...(hasCheck
      ? [
          `    held = max(1, int(len(data) * ${decimal(validation)}))`,
          "    data, check = random_split(data, [len(data) - held, held])",
          `    checks = DataLoader(check, batch_size=${batchSize})`,
        ]
      : []),
    `    batches = DataLoader(data, batch_size=${batchSize}, shuffle=True)`,
    ...(isPatient(training) ? ["    best, waited, weights = float('inf'), 0, None"] : []),
    "",
    `    for epoch in range(${epochs}):`,
    "        model.train()",
    "        for batch in batches:",
    "            optimizer.zero_grad()",
    "            loss = batch_loss(batch)",
    "            loss.backward()",
    "            optimizer.step()",
    ...(hasCheck
      ? [
          "",
          "        model.eval()",
          "        with torch.no_grad():",
          "            score = sum(batch_loss(b).item() for b in checks) / len(checks)",
          "        print(f'Epoch {epoch + 1}: loss {loss.item():.4f}, check {score:.4f}')",
        ]
      : ["        print(f'Epoch {epoch + 1}: loss {loss.item():.4f}')"]),
    ...(isPatient(training)
      ? [
          "",
          "        if score < best:",
          "            best, waited = score, 0",
          "            weights = {k: v.clone() for k, v in model.state_dict().items()}",
          "        else:",
          "            waited += 1",
          `            if waited >= ${patience}:`,
          "                break",
          "    if weights:",
          "        model.load_state_dict(weights)",
        ]
      : []),
  ];
}
