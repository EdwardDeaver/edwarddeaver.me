import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';

const blogCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    draft: z.boolean().optional(),
    featured: z.boolean().optional(),
    title: z.string().trim(),
    description: z.string().trim(),
    image: z.string().optional(),
    date: z.date(),
    /** Optional: when the post was last meaningfully changed. Used for dateModified; defaults to date. */
    updated: z.date().optional(),
    author: z.string(),
    categories: z.array(z.string()),
    tags: z.array(z.string()),
    /** Optional: "cities", "technology" or "cycling". Derived from categories/tags when omitted. */
    topic: z.enum(["cities", "technology", "cycling"]).optional(),
  }),
});
const portfolioCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/portfolio" }),
  schema: z.object({
    draft: z.boolean().optional(),
    featured: z.boolean().optional(),
    title: z.string().trim(),
    description: z.string().trim(),
    image: z.string().optional(),
    date: z.date(),
    /** Optional: when the post was last meaningfully changed. Used for dateModified; defaults to date. */
    updated: z.date().optional(),
    author: z.string(),
    categories: z.array(z.string()),
    tags: z.array(z.string()),
  }),
});
const authorCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/author" }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string().optional(),
    image: z.string().optional(),
  }),
});

// Pages collection schema
const pagesCollection = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/pages' }),
});

export const collections = {
  blog: blogCollection,
  author: authorCollection,
  pages: pagesCollection,
  portfolio: portfolioCollection,
}