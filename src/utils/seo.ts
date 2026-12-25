/**
 * Helpers for search-engine / LLM-facing metadata: absolute URLs,
 * optimized share images, and schema.org JSON-LD objects.
 */
import { baseURL, metadata, social } from "@config/site.config.json";
import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import type { CollectionEntry } from "astro:content";

const images = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/**/*.{jpeg,jpg,png,gif,webp}"
);

/** Absolute URL on the live site for a root-relative path. */
export const absoluteUrl = (path: string) => new URL(path, baseURL).href;

/**
 * Resolve a content image path (e.g. "assets/blog/foo.webp" or
 * "/assets/author/x.jpg") to an absolute URL of a 1200px JPEG suitable for
 * og:image and JSON-LD. Already-absolute URLs pass through unchanged.
 */
export async function shareImageUrl(
  path: string | undefined,
  /** Crop to a 1200x630 social card (salient-region crop) instead of keeping the aspect ratio. */
  card = false
): Promise<string | undefined> {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  const key = `/src/${path.replace(/^\//, "")}`;
  const loader = images[key];
  if (!loader) return undefined;
  const { default: src } = await loader();
  // Never upscale; for cards keep the 1.91:1 (1200x630) social ratio.
  const width = Math.min(1200, src.width);
  const img = card
    ? await getImage({ src, width, height: Math.round((width * 630) / 1200), position: "attention", format: "jpeg" })
    : await getImage({ src, width, format: "jpeg" });
  return absoluteUrl(img.src);
}

const sameAs = [social.linkedin, social.github, social.instagram].filter(Boolean);

/** schema.org Person describing the site owner. */
export async function personSchema(author?: CollectionEntry<"author">) {
  return {
    "@type": "Person",
    "@id": absoluteUrl("/#person"),
    name: metadata.author,
    url: absoluteUrl("/about/"),
    jobTitle: "Creative Technologist",
    description:
      author?.data.description ??
      "Creative technologist building immersive installations, hardware/software systems, and web APIs.",
    image: await shareImageUrl(author?.data.image),
    sameAs,
    // From the About page; keep in step with it.
    worksFor: {
      "@type": "CollegeOrUniversity",
      name: "Syracuse University",
      url: "https://www.syracuse.edu/",
    },
    hasOccupation: {
      "@type": "Occupation",
      name: "Full Stack Web Developer",
    },
    knowsAbout: [
      "Creative technology",
      "Augmented reality",
      "Virtual reality",
      "WebXR",
      "Interactive installations",
      "Creative coding",
      "Electromechanical and MIDI instruments",
      "Internet of Things",
      "Data visualization",
      "Civic technology",
      "Urban planning",
      "Python",
      "JavaScript",
      "C++",
      "FastAPI",
      "React",
      "openFrameworks",
      "Max/MSP",
      "Arduino",
      "Raspberry Pi",
      "TikTok Effect House",
    ],
  };
}

/** schema.org WebSite for the whole site. */
export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: metadata.title,
    url: absoluteUrl("/"),
    description: metadata.description,
    publisher: { "@id": absoluteUrl("/#person") },
  };
}

/** schema.org BlogPosting (blog) or CreativeWork (portfolio) for a post. */
export async function postSchema(
  post: CollectionEntry<"blog"> | CollectionEntry<"portfolio">,
  path: string,
  type: "BlogPosting" | "CreativeWork"
) {
  const { title, description, image, date, updated, tags, categories } = post.data;
  const url = absoluteUrl(path);
  return {
    "@type": type,
    "@id": `${url}#post`,
    headline: title,
    name: title,
    description,
    url,
    mainEntityOfPage: url,
    datePublished: date.toISOString(),
    dateModified: (updated ?? date).toISOString(),
    image: await shareImageUrl(image),
    author: { "@id": absoluteUrl("/#person"), "@type": "Person", name: post.data.author },
    publisher: { "@id": absoluteUrl("/#person") },
    keywords: [...tags, ...categories].join(", "),
    articleSection: categories[0],
    isPartOf: { "@id": absoluteUrl("/#website") },
  };
}

/** Wrap one or more schema objects in a JSON-LD @graph document. */
export const jsonLdGraph = (...nodes: object[]) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": nodes });
