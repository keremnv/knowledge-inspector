import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Its own port, so a development server on the default one is left alone.
process.env.KI_SOURCE_VITE_PORT = "8147";
export default defineConfig({
  ...base,
  testMatch: /\/source-[^/]+\.spec\.ts$/,
  use: { ...base.use, baseURL: "http://127.0.0.1:8147" },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 8147 --strictPort",
    url: "http://127.0.0.1:8147",
    reuseExistingServer: false,
  },
});
