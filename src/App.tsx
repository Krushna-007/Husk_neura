import { useEffect } from "react";
import { ReactFlowProvider } from "@xyflow/react";

import { AppShell } from "./components/AppShell";
import { DeviceWarning } from "./components/DeviceWarning";
import { NetworkProvider } from "./components/NetworkContext";
import { useFlowStore } from "./lib/flow-store";

function App() {
  const initializeHistory = useFlowStore((state) => state.initializeHistory);

  useEffect(() => {
    initializeHistory();
  }, [initializeHistory]);

  return (
    <ReactFlowProvider>
      <NetworkProvider>
        <DeviceWarning />
        <AppShell />
      </NetworkProvider>
    </ReactFlowProvider>
  );
}

export default App;
