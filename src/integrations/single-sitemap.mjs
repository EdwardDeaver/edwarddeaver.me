import { existsSync } from "node:fs";
import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @astrojs/sitemap always writes a sitemap index (sitemap-index.xml) pointing at
 * numbered chunks (sitemap-0.xml, ...). Some sitemap checkers only read the index
 * and report 0 URLs, so this merges every chunk into one plain sitemap.xml and
 * removes the index and chunks. Must be listed after sitemap() in the config.
 *
 * It also adds a <video:video> entry for every schema.org VideoObject a page
 * publishes in its JSON-LD (see src/utils/video.ts), so the sitemap lists the
 * self-hosted videos too.
 */

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** "PT1M23S" -> 83 */
const isoSeconds = (d) => {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(d ?? "");
  return m ? Math.round((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) : undefined;
};

/** Every VideoObject in a built page's JSON-LD. */
function pageVideos(html) {
  const videos = [];
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let data;
    try {
      data = JSON.parse(json);
    } catch {
      continue;
    }
    const nodes = [data].flat().flatMap((d) => d?.["@graph"] ?? [d]);
    videos.push(...nodes.filter((n) => n?.["@type"] === "VideoObject"));
  }
  return videos;
}

function videoXml(v) {
  const thumb = [v.thumbnailUrl].flat()[0];
  // Google requires a thumbnail, title, description and a content or player URL.
  if (!thumb || !v.name || !v.description || !v.contentUrl) return "";
  const seconds = isoSeconds(v.duration);
  return (
    "<video:video>" +
    `<video:thumbnail_loc>${esc(thumb)}</video:thumbnail_loc>` +
    `<video:title>${esc(v.name)}</video:title>` +
    `<video:description>${esc(v.description.slice(0, 2048))}</video:description>` +
    `<video:content_loc>${esc(v.contentUrl)}</video:content_loc>` +
    (seconds ? `<video:duration>${seconds}</video:duration>` : "") +
    (v.uploadDate ? `<video:publication_date>${esc(v.uploadDate)}</video:publication_date>` : "") +
    "</video:video>"
  );
}

export default function singleSitemap() {
  let basePath = "/";
  return {
    name: "single-sitemap",
    hooks: {
      "astro:config:done": ({ config }) => {
        basePath = config.base.endsWith("/") ? config.base : `${config.base}/`;
      },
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

        let videoCount = 0;
        const entries = [];
        for (const u of urls) {
          const loc = u.match(/<loc>([^<]*)<\/loc>/)?.[1];
          let path = loc ? decodeURI(new URL(loc).pathname) : "";
          if (path.startsWith(basePath)) path = path.slice(basePath.length);
          const file = join(root, path, path === "" || path.endsWith("/") ? "index.html" : "");
          let videos = "";
          if (loc && file.endsWith(".html") && existsSync(file)) {
            const parts = pageVideos(await readFile(file, "utf8")).map(videoXml).filter(Boolean);
            videoCount += parts.length;
            videos = parts.join("");
          }
          entries.push(videos ? u.replace("</url>", `${videos}</url>`) : u);
        }

        const out =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n' +
          entries.map((u) => `  ${u}`).join("\n") +
          "\n</urlset>\n";
        await writeFile(join(root, "sitemap.xml"), out);

        for (const f of [...chunks, "sitemap-index.xml"]) {
          await unlink(join(root, f)).catch(() => {});
        }
        logger.info(`sitemap.xml written with ${urls.length} URLs and ${videoCount} videos`);
      },
    },
  };
}
