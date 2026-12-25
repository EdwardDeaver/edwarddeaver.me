/**
 * Convert a blog/portfolio MDX entry into plain, self-contained markdown for
 * LLMs and feed readers: imports are dropped, site shortcodes become standard
 * markdown, and every link/image URL is made absolute.
 */
import type { CollectionEntry } from "astro:content";
import { absoluteUrl, shareImageUrl } from "@src/utils/seo";
import { attr, tagRe, videoTranscript } from "@src/utils/video";

export type Post = CollectionEntry<"blog"> | CollectionEntry<"portfolio">;
export type PostBase = "blog" | "portfolio";

/** Root-relative ("/media/x.mp4") or already-absolute URL -> absolute URL. */
const abs = (url: string) => (/^https?:\/\//.test(url) ? url : absoluteUrl(url));

/** Replace every match of a regex using an async replacer. */
async function replaceAsync(input: string, re: RegExp, fn: (m: string) => Promise<string>) {
  const matches = [...input.matchAll(re)].map((m) => m[0]);
  const out = await Promise.all(matches.map(fn));
  let i = 0;
  return input.replace(re, () => out[i++]);
}

/** The post body as markdown (no front matter). */
export async function postBodyMarkdown(post: Post): Promise<string> {
  const body = post.body ?? "";

  // Split on fenced code blocks so their contents (e.g. Csound XML tags) are left untouched.
  const parts = body.split(/(^```[\s\S]*?^```)/m);
  const converted = await Promise.all(
    parts.map(async (part, i) => {
      if (i % 2 === 1) return part; // code fence
      let s = part.replace(/^(import|export) .*$/gm, "");

      s = await replaceAsync(s, tagRe("AstroImage"), async (tag) => {
        const src = attr(tag, "src") ?? "";
        const alt = (attr(tag, "alt") ?? "").trim();
        const caption = attr(tag, "caption")?.trim();
        const url = (await shareImageUrl(src)) ?? abs(src);
        return `![${alt}](${url})${caption ? `\n\n*${caption}*` : ""}`;
      });
      s = s.replace(tagRe("Video"), (tag) => {
        const src = attr(tag, "src") ?? "";
        const poster = attr(tag, "poster");
        const link = `[Video: ${src.split("/").pop()}](${abs(src)})${poster ? ` (poster: ${abs(poster)})` : ""}`;
        const transcript = videoTranscript(src);
        return transcript ? `${link}\n\n> **Transcript (auto-generated):** ${transcript}` : link;
      });
      s = s.replace(tagRe("Datawrapper"), (tag) => {
        const version = attr(tag, "version") ?? "1";
        return `[${attr(tag, "label") ?? "Table"}: ${attr(tag, "title") ?? "Datawrapper"}](https://datawrapper.dwcdn.net/${attr(tag, "id")}/${version}/)`;
      });
      s = s.replace(tagRe("Vimeo"), (tag) => `[Vimeo video](https://vimeo.com/${attr(tag, "id")})`);
      s = s.replace(tagRe("YouTube"), (tag) => `[YouTube video](https://www.youtube.com/watch?v=${attr(tag, "id")})`);
      s = s.replace(tagRe("LinkPreview"), (tag) => `<${attr(tag, "id")}>`);
      s = s.replace(tagRe("Callout"), (tag) => `> **${attr(tag, "title") ?? ""}**`);

      // Root-relative markdown links/images -> absolute.
      s = s.replace(/\]\((\/[^)\s]*)\)/g, (_, url) => `](${absoluteUrl(url)})`);
      return s;
    })
  );

  return converted.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/** Full markdown document for a post: title, metadata, then body. */
export async function postMarkdown(post: Post, base: PostBase): Promise<string> {
  const { title, description, date, updated, categories, tags } = post.data;
  return [
    `# ${title}`,
    "",
    `> ${description.replace(/\s+/g, " ").trim()}`,
    "",
    `- URL: ${absoluteUrl(`/${base}/${post.id}/`)}`,
    `- Published: ${date.toISOString().slice(0, 10)}`,
    ...(updated ? [`- Updated: ${updated.toISOString().slice(0, 10)}`] : []),
    categories.length ? `- Categories: ${categories.join(", ")}` : "",
    tags.length ? `- Tags: ${tags.join(", ")}` : "",
    "",
    await postBodyMarkdown(post),
    "",
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
}
