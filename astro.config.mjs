import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import AutoImport from "astro-auto-import";
import astroExpressiveCode from "astro-expressive-code";
import { defineConfig } from "astro/config";
import config from "./src/config/site.config.json";
import prefixBase from "./src/integrations/prefix-base.mjs";
import singleSitemap from "./src/integrations/single-sitemap.mjs";

// https://astro.build/config
export default defineConfig({
  build: {
    // Inline CSS into each page so it doesn't block first render on a separate request.
    inlineStylesheets: "always",
  },
  vite: {
    plugins: [tailwindcss()],
  },
  site: config.baseURL,
  base: config.basePath ? config.basePath : "/",
  trailingSlash: config.trailingSlash ? "always" : "ignore",
  markdown: {
    remarkPlugins: [],
    extendDefaultPlugins: true,
  },
  integrations: [
    astroExpressiveCode({
      themes: "andromeeda",
      shiki: {
        wrap: false,
      },
    }),
    react(),
    sitemap(),
    // Collapse the index + chunks into one sitemap.xml (must come after sitemap()).
    singleSitemap(),
    AutoImport({
      imports: [
        "@components/helpers/AstroImage.astro",
        "@components/shortcodes/Callout.astro",
        "@components/shortcodes/Video.astro",
        "@components/shortcodes/Datawrapper.astro",
        {
          "astro-embed": ["LinkPreview", "YouTube", "Vimeo"],
        },
      ],
    }),
    mdx(),
    prefixBase(),
  ],
});
