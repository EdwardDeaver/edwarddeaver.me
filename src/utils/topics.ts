import type { CollectionEntry } from "astro:content";

/**
 * The writing is organised under three broad topics. A post can set
 * `topic: cities | technology | cycling` in its frontmatter; otherwise it is
 * derived from its categories and tags.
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
  cycling: {
    slug: "cycling",
    label: "Cycling",
    title: "Cycling & bikes",
    description: "Bike builds, gear reviews, and notes from riding and racing.",
  },
} as const;

export type TopicSlug = keyof typeof topics;

const cityTerms = /^(urbanism|urban[- ]planning|civic|civics|cities|city|housing|transit|transportation|co-?living|coop|zoning|gis)$/i;

const cyclingTerms = /^(cycling|bikes?|biking|bicycles?|bike-?packing|gravel|building-bike|shifting)$/i;

export const postTopic = (post: CollectionEntry<"blog">): TopicSlug => {
  const explicit = (post.data as { topic?: TopicSlug }).topic;
  if (explicit && explicit in topics) return explicit;
  const terms = [...post.data.categories, ...post.data.tags].map((t) => t.trim());
  // Cities first: a post about bike lanes or street design is about cities.
  if (terms.some((t) => cityTerms.test(t))) return "cities";
  if (terms.some((t) => cyclingTerms.test(t))) return "cycling";
  return "technology";
};

/** Number of posts in each topic, plus "all", for tabs and topic lists. */
export const topicCounts = (posts: CollectionEntry<"blog">[]) => {
  const counts = { all: posts.length } as Record<TopicSlug | "all", number>;
  for (const slug of Object.keys(topics) as TopicSlug[]) counts[slug] = 0;
  for (const post of posts) counts[postTopic(post)]++;
  return counts;
};

/** Titles in the content have stray leading/trailing spaces. */
export const cleanTitle = (title: string) => title.trim();
