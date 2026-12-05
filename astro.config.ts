import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import { markdownOptions } from "./src/blog/markdown";

export default defineConfig({
  site: "https://drwf.ink",
  vite: {
    // The color utility's extensionless ESM imports need Vite's resolution during the build.
    resolve: { noExternal: ["@material/material-color-utilities"] },
    plugins: [{
      name: "separate-astro-sync-cache",
      config({ server }) {
        // Astro sync, including the one run by check, uses a temporary Vite server.
        if (server?.middlewareMode) return { cacheDir: "node_modules/.vite-astro-sync" };
      },
    }],
  },
  markdown: {
    processor: unified(markdownOptions),
    shikiConfig: markdownOptions.shikiConfig,
  },
});
