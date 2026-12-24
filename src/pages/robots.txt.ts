import type { APIRoute } from "astro";

// AI crawlers are named explicitly so the policy is easy to change: swap
// "Allow: /" for "Disallow: /" under any bot to opt out of it.
const aiBots = [
  "GPTBot", // OpenAI training
  "OAI-SearchBot", // ChatGPT search
  "ChatGPT-User", // ChatGPT browsing on a user's behalf
  "ClaudeBot", // Anthropic training
  "Claude-SearchBot", // Claude search
  "Claude-User", // Claude browsing on a user's behalf
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended", // Gemini training
  "Applebot-Extended", // Apple Intelligence training
  "CCBot", // Common Crawl
];

export const GET: APIRoute = ({ site }) => {
  const body = [
    "User-agent: *",
    // Content Signals (contentsignals.org): yes to search, AI answers and AI training,
    // matching the Allow rules below. Set any to "no" to opt out of that use.
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    "Allow: /",
    "",
    ...aiBots.flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", ""]),
    `Sitemap: ${new URL(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/sitemap-index.xml`, site).href}`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
