import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The template writes links and media as root-relative paths ("/blog", "/media/x.mp4").
 * When the site is built with a subpath base (e.g. GitHub Pages at /testrepo/), this
 * rewrites those paths in the built HTML/CSS so they resolve under the base.
 * Does nothing when base is "/".
 */
export default function prefixBase() {
  let base = "/";
  return {
    name: "prefix-base",
    hooks: {
      "astro:config:done": ({ config }) => {
        base = config.base.replace(/\/$/, "");
      },
      "astro:build:done": async ({ dir, logger }) => {
        if (!base) return;
        const root = fileURLToPath(dir);
        const fix = (url) =>
          url.startsWith("/") && !url.startsWith("//") && url !== base && !url.startsWith(`${base}/`)
            ? base + url
            : url;
        const fixSrcset = (v) =>
          v
            .split(",")
            .map((part) => part.replace(/^(\s*)(\S+)/, (_, ws, u) => ws + fix(u)))
            .join(",");

        let changed = 0;
        const walk = async (d) => {
          for (const e of await readdir(d, { withFileTypes: true })) {
            const p = join(d, e.name);
            if (e.isDirectory()) await walk(p);
            else if (/\.(html|css)$/.test(e.name)) {
              const before = await readFile(p, "utf8");
              let after = before
                .replace(/\b(href|src|poster|action|data-src)=(["'])(\/[^"']*)\2/g, (_, a, q, u) => `${a}=${q}${fix(u)}${q}`)
                .replace(/\b(srcset)=(["'])([^"']*)\2/g, (_, a, q, v) => `${a}=${q}${fixSrcset(v)}${q}`)
                .replace(/url\((["']?)(\/[^)"']*)\1\)/g, (_, q, u) => `url(${q}${fix(u)}${q})`);
              if (after !== before) {
                await writeFile(p, after);
                changed++;
              }
            }
          }
        };
        await walk(root);
        logger.info(`prefixed root-relative URLs with ${base} in ${changed} files`);
      },
    },
  };
}
