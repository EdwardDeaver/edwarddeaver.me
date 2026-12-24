import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import AutoImport from "astro-auto-import";
import astroExpressiveCode from "astro-expressive-code";
import { defineConfig } from "astro/config";
import config from "./src/config/site.config.json";
import prefixBase from "./src/integrations/prefix-base.mjs";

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
    // home-03 is an unused template demo (noindex); keep it out of the sitemap.
    sitemap({ filter: (page) => !page.includes("/home-03") }),
    AutoImport({
      imports: [
        "@components/helpers/AstroImage.astro",
        "@components/shortcodes/Callout.astro",
        "@components/shortcodes/Video.astro",
        {
          "astro-embed": ["LinkPreview", "YouTube", "Vimeo"],
        },
      ],
    }),
    mdx(),
    prefixBase(),
  ],
});
