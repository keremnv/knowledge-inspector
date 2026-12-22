import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The two faces of `design/type.ts`, in the weights it names and no others.
import "@fontsource/dm-mono/latin-400.css";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/jost/latin-600.css";
import App from "./App";
import "./styles/base.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
