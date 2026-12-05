import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import { markdownOptions } from "./src/blog/markdown";

export default defineConfig({
  site: "https://drwf.ink",
  vite: {
    // The color utility's extensionless ESM imports need Vite's resolution during the build.
    resolve: { noExternal: ["@material/material-color-utilities"] },
  },
  markdown: {
    processor: unified(markdownOptions),
    shikiConfig: markdownOptions.shikiConfig,
  },
});
