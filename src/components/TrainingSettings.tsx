// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** How the network will be trained. Shown when no layer is selected. */
import { useFlowStore } from "../lib/flow-store";
import { LOSSES, OPTIMIZERS, type Training } from "../lib/training";
import { ChoiceRow, NumberRow, RowGroup, RowNote } from "./ui/setting-rows";

const percent = (value: number) => `${Math.round(value * 100)}%`;
/** 0.00001 is easier to compare than 1e-5. */
const plain = (value: number) => (value === 0 ? "0" : value.toFixed(6).replace(/\.?0+$/, ""));

export function TrainingSettings() {
  const { training, setTraining } = useFlowStore();
  const set = <K extends keyof Training>(key: K) => (value: Training[K], isPreview?: boolean) =>
    setTraining({ ...training, [key]: value }, isPreview);

  return (
    <section aria-label="Training settings" className="p-4">
      <h2 className="text-[15px] leading-6">Training</h2>
      <p className="mb-4 text-[13px] leading-5 text-ink-muted">
        These go into the code. Select a layer to change that layer.
      </p>
      <div className="space-y-4">
        <RowGroup>
          <ChoiceRow label="Optimizer" hint="How weights are updated after each batch" value={training.optimizer} options={OPTIMIZERS} onChange={(value) => set("optimizer")(value as Training["optimizer"])} />
          <NumberRow label="Learning rate" hint="How big each update is. Too high never settles, too low takes forever." value={training.learningRate} min={0.000001} max={1} digits={6} log format={plain} onChange={set("learningRate")} />
          {training.optimizer === "sgd" && (
            <NumberRow label="Momentum" hint="How much of the last update carries on" value={training.momentum} min={0} max={0.999} digits={3} onChange={set("momentum")} />
          )}
          <NumberRow label="Weight decay" hint="Pulls weights towards zero, against overfitting" value={training.weightDecay} min={0} max={0.1} digits={4} format={plain} onChange={set("weightDecay")} />
          <ChoiceRow label="Loss" hint="What counts as being wrong" value={training.loss} options={LOSSES} onChange={(value) => set("loss")(value as Training["loss"])} />
        </RowGroup>
        <RowGroup>
          <NumberRow label="Epochs" hint="How many times it sees all the data" value={training.epochs} min={1} max={1000} log onChange={set("epochs")} />
          <NumberRow label="Batch size" hint="How many examples per update" value={training.batchSize} min={1} max={4096} log onChange={set("batchSize")} />
          <NumberRow label="Kept aside to check" hint="Data the network never trains on" value={training.validation} min={0} max={0.5} digits={2} format={percent} onChange={set("validation")} />
          <NumberRow label="Stop early" hint="Stop after this many epochs without progress" value={training.patience} min={0} max={50} format={(value) => (value === 0 ? "never" : `after ${value} epochs`)} onChange={set("patience")} />
        </RowGroup>
        {training.patience > 0 && training.validation === 0 && (
          <RowNote>Stopping early needs data to check on. Keep some aside first.</RowNote>
        )}
      </div>
    </section>
  );
}
