/**
 * /llms.txt — a plain-markdown index of the site for LLMs (https://llmstxt.org).
 * Generated at build time from the content collections.
 */
import { metadata, social } from "@config/site.config.json";
import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";

type Post = CollectionEntry<"blog"> | CollectionEntry<"portfolio">;

const byDateDesc = (a: Post, b: Post) => b.data.date.valueOf() - a.data.date.valueOf();
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) =>
    new URL(`${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`, site).href;
  const [author] = await getCollection("author");
  const portfolio = (await getCollection("portfolio")).filter((p) => !p.data.draft).sort(byDateDesc);
  const blog = (await getCollection("blog")).filter((p) => !p.data.draft).sort(byDateDesc);

  const entry = (p: Post, base: string) =>
    `- [${p.data.title}](${url(`/${base}/${p.id}/`)}): ${oneLine(p.data.description)} (${p.data.date
      .toISOString()
      .slice(0, 10)}; ${p.data.categories.join(", ")}; [markdown](${url(`/${base}/${p.id}.md`)}))`;

  const body = [
    `# ${metadata.title}`,
    "",
    `> ${oneLine(author?.data.description ?? metadata.description)}`,
    "",
    `${metadata.author} is a creative technologist working across hardware and software: immersive and AR/VR installations, creative coding, electromechanical projects, and web APIs and data visualization. This site is his portfolio and blog.`,
    "",
    "Every post below is also available as plain markdown at the same URL with `.md` in place of the trailing slash.",
    "",
    "## About",
    "",
    `- [About ${metadata.author}](${url("/about/")}): Background, skills, and tools`,
    `- [Contact](${url("/contact/")})`,
    `- [GitHub](${social.github})`,
    `- [LinkedIn](${social.linkedin})`,
    "",
    "## Portfolio",
    "",
    ...portfolio.map((p) => entry(p, "portfolio")),
    "",
    "## Blog",
    "",
    ...blog.map((p) => entry(p, "blog")),
    "",
    "## Optional",
    "",
    `- [RSS feed](${url("/rss.xml")})`,
    `- [Sitemap](${url("/sitemap-index.xml")})`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
