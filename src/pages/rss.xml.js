/**
 * /rss.xml — blog and portfolio posts, newest first, with full post content
 * (rendered from the same markdown served at /<base>/<slug>.md).
 */
import rss from '@astrojs/rss';
import { baseURL, metadata } from "@config/site.config.json";
import { getCollection } from 'astro:content';
import { marked } from 'marked';
import { postBodyMarkdown } from '@src/utils/postMarkdown';

export async function GET() {
  const collections = /** @type {const} */ (['blog', 'portfolio']);
  const posts = (
    await Promise.all(
      collections.map(async (base) =>
        (await getCollection(base))
          .filter((post) => !post.data.draft)
          .map((post) => ({ post, base }))
      )
    )
  )
    .flat()
    .sort((a, b) => b.post.data.date.valueOf() - a.post.data.date.valueOf());

  const items = await Promise.all(
    posts.map(async ({ post, base }) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description,
      link: `/${base}/${post.id}/`,
      categories: [...post.data.categories, ...post.data.tags],
      content: await marked.parse(await postBodyMarkdown(post)),
    }))
  );

  return rss({
    title: metadata.title,
    description: metadata.description,
    site: baseURL,
    items,
    customData: `
      <language>en-us</language>
      <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
      <atom:link href="${new URL('/rss.xml', baseURL).href}" rel="self" type="application/rss+xml"/>
    `,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
  });
}
