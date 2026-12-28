import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { startAutosave } from "./lib/project-file";
import { startCounting } from "./lib/visits";

startAutosave();
startCounting();

// A page left open during an update asks for files that are gone. Loading again gets the new ones.
window.addEventListener("vite:preloadError", () => {
  const last = Number(sessionStorage.getItem("neura_reloaded") ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem("neura_reloaded", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
