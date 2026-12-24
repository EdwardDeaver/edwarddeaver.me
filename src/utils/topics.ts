import type { CollectionEntry } from "astro:content";

/**
 * The writing is organised under two broad topics. A post can set
 * `topic: cities | technology` in its frontmatter; otherwise it is derived
 * from its categories and tags.
 */
export const topics = {
  cities: {
    slug: "cities",
    label: "Cities",
    title: "Cities & urbanism",
    description: "Notes on urban planning, housing, streets, and how the places we live could work better.",
  },
  technology: {
    slug: "technology",
    label: "Technology",
    title: "Technology & making",
    description: "Build logs, experiments, and reflections on creative technology, hardware, and the web.",
  },
} as const;

export type TopicSlug = keyof typeof topics;

const cityTerms = /^(urbanism|urban[- ]planning|civic|civics|cities|city|housing|transit|transportation|co-?living|coop|zoning|gis)$/i;

export const postTopic = (post: CollectionEntry<"blog">): TopicSlug => {
  const explicit = (post.data as { topic?: TopicSlug }).topic;
  if (explicit && explicit in topics) return explicit;
  const terms = [...post.data.categories, ...post.data.tags];
  return terms.some((t) => cityTerms.test(t.trim())) ? "cities" : "technology";
};

/** Titles in the content have stray leading/trailing spaces. */
export const cleanTitle = (title: string) => title.trim();
