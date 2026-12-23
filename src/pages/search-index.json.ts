/**
 * /search-index.json: a slim, static index of blog posts for the header
 * search. It is fetched only when someone opens search, so the full post
 * text is no longer inlined into every page's HTML.
 */
import type { APIRoute } from "astro";
import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { getCollection } from "astro:content";

const images = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/**/*.{jpeg,jpg,png,gif,svg,webp}"
);

const normalizeSrcPath = (path: string) => `${path.startsWith("a") ? "/src/" : "/src"}${path}`;

// Reduce MDX/markdown to searchable plain text.
const plainText = (body = "") =>
  body
    .replace(/^(import|export) .*$/gm, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_`>{}|~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export const GET: APIRoute = async () => {
  const posts = (await getCollection("blog"))
    .filter((p) => !p.data.draft)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  const index = await Promise.all(
    posts.map(async (post) => {
      let image: string | undefined;
      const loader = post.data.image ? images[normalizeSrcPath(post.data.image)] : undefined;
      if (loader) {
        const img = await getImage({ src: (await loader()).default, width: 380, height: 214, format: "webp" });
        image = img.src;
      }
      return {
        id: post.id,
        title: post.data.title,
        description: post.data.description ?? "",
        date: post.data.date.toISOString(),
        tags: post.data.tags ?? [],
        categories: post.data.categories ?? [],
        image,
        text: plainText(post.body),
      };
    })
  );

  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
