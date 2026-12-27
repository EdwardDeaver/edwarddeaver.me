import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @astrojs/sitemap always writes a sitemap index (sitemap-index.xml) pointing at
 * numbered chunks (sitemap-0.xml, ...). Some sitemap checkers only read the index
 * and report 0 URLs, so this merges every chunk into one plain sitemap.xml and
 * removes the index and chunks. Must be listed after sitemap() in the config.
 */
export default function singleSitemap() {
  return {
    name: "single-sitemap",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const chunks = (await readdir(root)).filter((f) => /^sitemap-\d+\.xml$/.test(f));
        if (!chunks.length) {
          logger.warn("No sitemap chunks found; sitemap.xml not written.");
          return;
        }

        const urls = [];
        for (const f of chunks.sort()) {
          const xml = await readFile(join(root, f), "utf8");
          urls.push(...(xml.match(/<url>[\s\S]*?<\/url>/g) ?? []));
        }

        const out =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.map((u) => `  ${u}`).join("\n") +
          "\n</urlset>\n";
        await writeFile(join(root, "sitemap.xml"), out);

        for (const f of [...chunks, "sitemap-index.xml"]) {
          await unlink(join(root, f)).catch(() => {});
        }
        logger.info(`sitemap.xml written with ${urls.length} URLs`);
      },
    },
  };
}
