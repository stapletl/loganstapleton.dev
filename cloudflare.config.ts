import { defineConfig } from "cf/config";
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "portfolio",
    compatibilityDate: "2026-12-25",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    domains: ["loganstapleton.dev"],
    observability: { logs: { enabled: true } },
  },
});
