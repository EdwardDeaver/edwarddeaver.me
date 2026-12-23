import { slugify } from "./textConverter";

type Post = { data: { [key: string]: any } };

// Taxonomy terms that differ only in case or spacing ("Arduino" / "arduino",
// "mit reality hack" / "mit-reality-hack") share one URL, so they are grouped by
// slug. The first spelling seen is used as the label.
const groupBySlug = <T extends Post>(posts: T[], key: string) => {
  const groups = new Map<string, { label: string; posts: T[] }>();
  for (const post of posts) {
    const items: string[] = Array.isArray(post.data[key]) ? post.data[key] : [];
    for (const item of items) {
      const slug = slugify(item);
      const group = groups.get(slug) ?? { label: item, posts: [] };
      if (!group.posts.includes(post)) group.posts.push(post);
      groups.set(slug, group);
    }
  }
  return groups;
};

// Get Taxonomy With Counts, sorted by count (descending)
export const getTaxonomyWithCounts = (posts: Post[], key: string) => {
  const groups = [...groupBySlug(posts, key).values()].sort(
    (a, b) => b.posts.length - a.posts.length
  );
  const allItems = groups.map((g) => g.label);
  const itemCounts: { [label: string]: number } = Object.fromEntries(
    groups.map((g) => [g.label, g.posts.length])
  );
  return { allItems, itemCounts };
};

// One entry per taxonomy URL, with that term's posts (newest first)
export const getTaxonomyPaths = <T extends Post>(posts: T[], key: string) =>
  [...groupBySlug(posts, key).entries()].map(([slug, { label, posts }]) => ({
    slug,
    label,
    posts: posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf()),
  }));
