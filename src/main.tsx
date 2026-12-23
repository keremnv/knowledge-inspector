import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The two faces of `design/type.ts`, in the weights it names and no others.
// `latin-ext` is for ş, ğ, İ, ł and their like; the browser fetches it only when one is on the page.
import "@fontsource/red-hat-mono/latin-400.css";
import "@fontsource/red-hat-mono/latin-ext-400.css";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-ext-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/jost/latin-ext-500.css";
import "@fontsource/jost/latin-600.css";
import "@fontsource/jost/latin-ext-600.css";
import App from "./App";
import { designVariables } from "./design/css";
import "./styles/index.css";

for (const [name, value] of Object.entries(designVariables("light"))) document.documentElement.style.setProperty(name, value);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
