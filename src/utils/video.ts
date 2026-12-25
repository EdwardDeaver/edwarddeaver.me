/**
 * Helpers for self-hosted videos (the <Video> shortcode): transcripts from
 * generated captions, durations read from the MP4 files, and schema.org
 * VideoObject data so search engines and AI tools can index the videos.
 */
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import type { CollectionEntry } from "astro:content";
import { absoluteUrl, shareImageUrl } from "@src/utils/seo";

type Post = CollectionEntry<"blog"> | CollectionEntry<"portfolio">;

/** Read a quoted (or {number}) JSX attribute value from a tag string. */
export const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|\\{([^}]*)\\})`))?.slice(1).find((v) => v !== undefined);

/** Regex for a self-closing JSX tag; quoted/braced attribute values may contain ">". */
export const tagRe = (name: string) =>
  new RegExp(`<${name}\\b(?:"[^"]*"|'[^']*'|\\{[^}]*\\}|[^>"'{])*\\/>`, "g");

/** Root-relative ("/media/x.mp4") or already-absolute URL -> absolute URL. */
const abs = (url: string) => (/^https?:\/\//.test(url) ? url : absoluteUrl(url));

/**
 * Plain-text transcript of a self-hosted video from its generated captions
 * (public/media/captions/<name>.vtt, see scripts/generate-captions.sh), if any.
 * Videos with no speech have a .none marker instead and get no transcript.
 */
export function videoTranscript(src: string): string | undefined {
  const vtt = src.replace(/^\/media\/(.+)\.mp4$/, "public/media/captions/$1.vtt");
  if (vtt === src || !existsSync(vtt)) return undefined;
  const text = readFileSync(vtt, "utf-8")
    .split(/\r?\n/)
    .filter((line) => line && line !== "WEBVTT" && !line.includes("-->") && !/^\d+$/.test(line))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text || undefined;
}

/**
 * Duration of an MP4 in seconds, read from the movie header (moov/mvhd) without
 * loading the whole file. Undefined if the file is missing or can't be parsed.
 */
export function mp4DurationSeconds(src: string): number | undefined {
  const path = `public${src}`;
  if (!src.startsWith("/") || !existsSync(path)) return undefined;
  const fd = openSync(path, "r");
  try {
    const size = fstatSync(fd).size;
    const read = (pos: number, len: number) => {
      const buf = Buffer.alloc(len);
      readSync(fd, buf, 0, len, pos);
      return buf;
    };
    // Walk the boxes in [start, end); return [contentStart, contentEnd] of the first one of `type`.
    const find = (type: string, start: number, end: number): [number, number] | undefined => {
      let pos = start;
      while (pos + 8 <= end) {
        const head = read(pos, 16);
        let boxSize = head.readUInt32BE(0);
        let headerLen = 8;
        if (boxSize === 1) {
          boxSize = Number(head.readBigUInt64BE(8));
          headerLen = 16;
        } else if (boxSize === 0) {
          boxSize = end - pos;
        }
        if (boxSize < headerLen) return undefined;
        if (head.toString("latin1", 4, 8) === type) return [pos + headerLen, pos + boxSize];
        pos += boxSize;
      }
      return undefined;
    };
    const moov = find("moov", 0, size);
    const mvhd = moov && find("mvhd", moov[0], moov[1]);
    if (!mvhd) return undefined;
    const h = read(mvhd[0], 32);
    const v1 = h[0] === 1;
    const timescale = v1 ? h.readUInt32BE(20) : h.readUInt32BE(12);
    let duration = v1 ? Number(h.readBigUInt64BE(24)) : h.readUInt32BE(16);
    if (!duration) {
      // Fragmented MP4: the total is in moov/mvex/mehd, when the encoder wrote one.
      const mvex = find("mvex", moov[0], moov[1]);
      const mehd = mvex && find("mehd", mvex[0], mvex[1]);
      if (mehd) {
        const e = read(mehd[0], 12);
        duration = e[0] === 1 ? Number(e.readBigUInt64BE(4)) : e.readUInt32BE(4);
      }
    }
    return timescale && duration ? duration / timescale : undefined;
  } catch {
    return undefined;
  } finally {
    closeSync(fd);
  }
}

/** Seconds -> ISO 8601 duration ("PT1M23S"). */
const isoDuration = (seconds: number) => {
  const s = Math.max(1, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s % 60 ? `${s % 60}S` : ""}`;
};

/** Thumbnail for a video: its poster, else public/media/thumbnails/<name>.jpg if present. */
function videoThumbnail(src: string, poster?: string) {
  if (poster) return poster;
  const name = src.replace(/^\/media\/(.+?)(\.av1|\.hevc)?\.mp4$/, "$1");
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    const p = `/media/thumbnails/${name}.${ext}`;
    if (existsSync(`public${p}`)) return p;
  }
  return undefined;
}

const plainHeading = (h: string) =>
  h
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/^#+\s*/, "")
    .replace(/[*_`]/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[:;,.-]+$/, "")
    // Keep long headings (some are full sentences) to a readable video name.
    .replace(/^(.{60}\S*)\s.+$/, "$1…");

export interface PostVideo {
  src: string;
  poster?: string;
  /** The nearest markdown heading above the video in the post, if any. */
  heading?: string;
}

/** Every <Video> in a post's MDX body, in order, outside code fences. */
export function postVideos(post: Post): PostVideo[] {
  const parts = (post.body ?? "").split(/(^```[\s\S]*?^```)/m);
  const videos: PostVideo[] = [];
  let heading: string | undefined;
  parts.forEach((part, i) => {
    if (i % 2 === 1) return; // code fence
    // Interleave headings and video tags in document order.
    const re = new RegExp(`^#{1,6}\\s+(.+)$|${tagRe("Video").source}`, "gm");
    for (const m of part.matchAll(re)) {
      if (m[1] !== undefined) {
        heading = plainHeading(m[1]);
        continue;
      }
      const src = attr(m[0], "src");
      if (src) videos.push({ src, poster: attr(m[0], "poster"), heading });
    }
  });
  return videos;
}

/** schema.org VideoObject nodes for every self-hosted video in a post. */
export async function videoSchemas(post: Post, path: string) {
  const { title, description, date, updated, image } = post.data;
  const pageUrl = absoluteUrl(path);
  const fallbackThumb = await shareImageUrl(image);
  const videos = postVideos(post);
  // Name each video after its section; number them when names would repeat.
  // A heading that repeats the title ("Team Amadeus" in "MIT Reality Hack 2023: Team Amadeus") adds nothing.
  const names = videos.map((v) =>
    v.heading && !title.toLowerCase().includes(v.heading.toLowerCase()) ? `${title}: ${v.heading}` : title
  );
  const counts = names.reduce<Record<string, number>>((c, n) => ((c[n] = (c[n] ?? 0) + 1), c), {});
  const seen: Record<string, number> = {};

  return videos.flatMap((v, i) => {
    const thumb = videoThumbnail(v.src, v.poster);
    const thumbnailUrl = thumb ? abs(thumb) : fallbackThumb;
    if (!thumbnailUrl) return []; // Google requires a thumbnail
    const name = counts[names[i]] > 1 ? `${names[i]} (video ${(seen[names[i]] = (seen[names[i]] ?? 0) + 1)})` : names[i];
    const seconds = mp4DurationSeconds(v.src);
    const transcript = videoTranscript(v.src);
    return [
      {
        "@type": "VideoObject",
        "@id": `${pageUrl}#video-${i + 1}`,
        name,
        description,
        thumbnailUrl,
        uploadDate: date.toISOString(),
        ...(updated ? { dateModified: updated.toISOString() } : {}),
        contentUrl: abs(v.src),
        ...(seconds ? { duration: isoDuration(seconds) } : {}),
        ...(transcript ? { transcript, inLanguage: "en" } : {}),
        isPartOf: { "@id": `${pageUrl}#post` },
        author: { "@id": absoluteUrl("/#person") },
      },
    ];
  });
}
