import { defineConfig } from "vite";

// Static SPA. base "./" keeps asset URLs relative so it works from a GitHub
// Pages project subpath (or any static host) with no extra config.
export default defineConfig({
  base: "./",
  build: { outDir: "dist", target: "es2020" },
});
