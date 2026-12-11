import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { fileStore, journalDevMiddleware } from "./server/dev-api.ts";

// VITE_CDN_FONTS=1 (used by `yarn build:static`): load the same @fontsource fonts from jsDelivr
// instead of bundling the .woff2 files, for hosts that serve only reviewed, text-based files.
// Pinned to the versions in package.json / yarn.lock.
const FONTS = ["playfair-display@5.3.1", "lora@5.3.1", "geist@5.3.1"];
function cdnFonts(): Plugin {
  return {
    name: "cdn-fonts",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.endsWith("/src/index.css")) return null;
      return code.replace(/^@import "@fontsource-variable\/[^"]+";\n?/gm, "");
    },
    transformIndexHtml: () =>
      FONTS.map((name) => ({
        tag: "link",
        attrs: { rel: "stylesheet", href: `https://cdn.jsdelivr.net/npm/@fontsource-variable/${name}/index.css` },
        injectTo: "head" as const,
      })),
  };
}

// Serves the journal API locally (the same code as the Netlify/Cloudflare functions), before the
// /api → FastAPI proxy below, so `yarn dev` and `yarn preview` work with no other process.
function journalApi(): Plugin {
  const store = fileStore(path.resolve(__dirname, ".journal-dev"));
  const env = { OWNER_ID: process.env.OWNER_ID, OWNER_PASSWORD: process.env.OWNER_PASSWORD };
  return {
    name: "journal-api",
    configureServer(server) {
      server.middlewares.use(journalDevMiddleware(store, env));
    },
    configurePreviewServer(server) {
      server.middlewares.use(journalDevMiddleware(store, env));
    },
  };
}

export default defineConfig({
  // cdnFonts must come before tailwindcss(), which compiles index.css (and its @imports) first.
  plugins: [journalApi(), ...(process.env.VITE_CDN_FONTS === "1" ? [cdnFonts()] : []), react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    // Every backend route lives under /api; the frontend always calls relative paths.
    proxy: { "/api": { target: "http://localhost:8001", changeOrigin: true } },
  },
});
