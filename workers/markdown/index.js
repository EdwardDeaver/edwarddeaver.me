// Serves the site's existing markdown copies to agents that send
// "Accept: text/markdown". Every other request passes through to GitHub Pages.
//
// A fetch() to this same domain from a Worker on a route goes to the origin
// (GitHub Pages), not back through this Worker, so it can't loop.
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (isRead && wantsMarkdown(request.headers.get("Accept"))) {
      const mdPath = markdownPathFor(url.pathname);
      if (mdPath) {
        const md = await fetch(new URL(mdPath, url), { method: request.method });
        if (md.ok) {
          const res = new Response(md.body, md);
          res.headers.set("Content-Type", "text/markdown; charset=utf-8");
          res.headers.set("Vary", "Accept");
          res.headers.set("Content-Location", mdPath);
          return res;
        }
      }
    }

    const res = await fetch(request);
    // HTML pages now vary on Accept; tell caches so they don't mix the two.
    if ((res.headers.get("Content-Type") || "").startsWith("text/html")) {
      const out = new Response(res.body, res);
      out.headers.append("Vary", "Accept");
      return out;
    }
    return res;
  },
};

// True when the client lists text/markdown and hasn't refused it (q=0).
export function wantsMarkdown(accept) {
  if (!accept) return false;
  return accept.split(",").some((part) => {
    const [type, ...params] = part.trim().toLowerCase().split(";");
    if (type.trim() !== "text/markdown") return false;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    return !q || parseFloat(q.slice(2)) > 0;
  });
}

// Pages with a markdown copy: the home page (llms.txt) and each blog post or
// portfolio item ("/blog/post/" -> "/blog/post.md"). Returns null otherwise.
export function markdownPathFor(path) {
  if (path === "/" || path === "/index.html") return "/llms.txt";
  const m = path.match(/^\/(blog|portfolio)\/([^/.]+)\/?$/);
  if (m && !["page", "archive", "topics"].includes(m[2])) return `/${m[1]}/${m[2]}.md`;
  return null;
}
