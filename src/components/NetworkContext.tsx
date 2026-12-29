// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** Shares one analysis of the network with everything that shows it. */
import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";

import { useFlowStore } from "../lib/flow-store";
import { analyseNetwork, type Network } from "../lib/network-status";

const NetworkContext = createContext<Network>(analyseNetwork([], []));

export function NetworkProvider({ children }: { children: ReactNode }) {
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const graph = useRef({ nodes, edges });
  graph.current = { nodes, edges };

  // Moving or selecting a layer changes nothing here, so only the structure
  // counts. Without this every layer would render again on each drag frame.
  const structure = JSON.stringify([
    nodes.map(({ id, data }) => [id, data.type, data.params, data.name, data.off]),
    edges.map(({ source, target }) => [source, target]),
  ]);
  const network = useMemo(
    () => analyseNetwork(graph.current.nodes, graph.current.edges),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [structure]
  );
  return <NetworkContext.Provider value={network}>{children}</NetworkContext.Provider>;
}

export const useNetwork = () => useContext(NetworkContext);
