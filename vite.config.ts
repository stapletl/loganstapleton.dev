import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    // The page never changes between requests, so it is rendered once at build time and served as a file.
    // The Worker itself only runs for addresses that don't exist.
    tanstackStart({ pages: [{ path: "/" }], prerender: { enabled: true, crawlLinks: false } }),
    react(),
  ],
});
