/** Shares one analysis of the network, and its activations, with everything that shows them. */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  computeActivations,
  type ActivationCache,
  type Activations,
} from "../lib/activations";
import { parseGraphToDAG } from "../lib/dag-parser";
import { useFlowStore } from "../lib/flow-store";
import { analyseNetwork, type Network } from "../lib/network-status";
import { useUiStore } from "../lib/ui-store";

interface SharedNetwork extends Network {
  activations: Activations;
}

const NOTHING: Activations = new Map();

const NetworkContext = createContext<SharedNetwork>({
  ...analyseNetwork([], []),
  activations: NOTHING,
});

export function NetworkProvider({ children }: { children: ReactNode }) {
  const { nodes, edges } = useFlowStore();
  const digit = useUiStore((state) => state.digit);
  const [activations, setActivations] = useState(NOTHING);
  const cache = useRef<ActivationCache>(new Map());
  const graph = useRef({ nodes, edges });
  graph.current = { nodes, edges };

  // Moving or selecting a layer changes nothing here, so only the structure
  // counts. Without this every layer would render again on each drag frame.
  const structure = JSON.stringify([
    nodes.map(({ id, data }) => [id, data.type, data.params]),
    edges.map(({ source, target }) => [source, target]),
  ]);
  const network = useMemo(
    () => analyseNetwork(graph.current.nodes, graph.current.edges),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [structure]
  );

  // After the frame, so a slider stays smooth on a large network.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const dag = parseGraphToDAG(graph.current.nodes, graph.current.edges);
      setActivations(
        dag.isValid ? computeActivations(dag, network.shapes, digit, cache.current) : NOTHING
      );
    });
    return () => window.clearTimeout(timer);
  }, [network, digit]);

  const shared = useMemo(() => ({ ...network, activations }), [network, activations]);
  return <NetworkContext.Provider value={shared}>{children}</NetworkContext.Provider>;
}

export const useNetwork = () => useContext(NetworkContext);
