// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Settings for what is selected: one layer, several, or the training. */
import { useFlowStore } from "../lib/flow-store";
import { useGraphActions } from "../lib/use-graph-actions";
import { LayerSettings } from "./LayerSettings";
import { TrainingSettings } from "./TrainingSettings";
import { Button } from "./ui/button";
import { Icon } from "./ui/icon";

export function SettingsPanel() {
  const nodes = useFlowStore((state) => state.nodes);
  const actions = useGraphActions();
  const selected = nodes.filter((node) => node.selected);

  if (selected.length === 1) return <LayerSettings key={selected[0].id} node={selected[0]} />;
  if (selected.length === 0) return <TrainingSettings />;

  const ids = selected.map(({ id }) => id);
  return (
    <section aria-label="Selected layers" className="p-4">
      <h2 className="text-[15px] leading-6">{selected.length} layers selected</h2>
      <p className="text-[13px] leading-5 text-ink-muted">Drag one to move them all.</p>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" size="sm" onClick={() => actions.duplicate(ids)}>
          <Icon name="copy" />
          Duplicate
        </Button>
        <Button variant="secondary" size="sm" className="hover:text-danger" onClick={() => actions.remove(ids)}>
          <Icon name="trash-2" />
          Delete
        </Button>
      </div>
    </section>
  );
}
