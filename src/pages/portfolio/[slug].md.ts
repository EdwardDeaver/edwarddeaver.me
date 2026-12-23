/**
 * /portfolio/<slug>.md — plain-markdown copy of each portfolio post for LLMs.
 * Linked from /llms.txt and from each post's <head>.
 */
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { postMarkdown, type Post } from "@src/utils/postMarkdown";

export const getStaticPaths = (async () => {
  const posts = (await getCollection("portfolio")).filter((p) => !p.data.draft);
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) =>
  new Response(await postMarkdown(props.post as Post, "portfolio"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
