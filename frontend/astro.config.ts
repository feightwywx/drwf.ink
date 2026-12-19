import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import { markdownOptions } from "./src/blog/markdown";

const localEnvPath = new URL(".env.local", import.meta.url);
const localEnv = existsSync(localEnvPath) ? parseEnv(readFileSync(localEnvPath, "utf8")) : {};
const crocutaUrl = process.env.CROCUTA_URL ?? localEnv.CROCUTA_URL;
const crocutaToken = process.env.CROCUTA_TOKEN ?? localEnv.CROCUTA_TOKEN;

export default defineConfig({
  site: "https://drwf.ink",
  vite: {
    server: {
      proxy: crocutaUrl && crocutaToken ? {
        "^/api/blog/[A-Za-z0-9][A-Za-z0-9_-]{0,127}/comments$": {
          target: crocutaUrl,
          headers: { Authorization: `Bearer ${crocutaToken}` },
          configure(proxy) {
            proxy.on("proxyReq", (outgoing, incoming) => {
              outgoing.setHeader("X-Forwarded-For", incoming.socket.remoteAddress!);
            });
          },
        },
      } : undefined,
    },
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
