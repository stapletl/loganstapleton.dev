import { defineConfig } from "cf/config";
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    // As the Worker is called on Cloudflare, or a deploy from here would make a second one.
    name: "loganstapleton-dev",
    compatibilityDate: "2026-12-25",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    domains: ["loganstapleton.dev"],
    observability: { logs: { enabled: true } },
  },
});
