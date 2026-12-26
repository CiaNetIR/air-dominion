import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { AirDominion } from "../src/game/AirDominion";

const root = document.getElementById("root");
if (!root) {
  throw new Error("AIR DOMINION could not find its page root");
}

createRoot(root).render(
  <StrictMode>
    <AirDominion />
  </StrictMode>,
);
