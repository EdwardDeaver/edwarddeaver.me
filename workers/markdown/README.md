# Markdown Worker

A Cloudflare Worker in front of the GitHub Pages site. When a request sends
`Accept: text/markdown`, it returns the page's markdown copy instead of HTML:

| Page                   | Markdown served       |
|------------------------|-----------------------|
| `/`                    | `/llms.txt`           |
| `/blog/<slug>/`        | `/blog/<slug>.md`     |
| `/portfolio/<slug>/`   | `/portfolio/<slug>.md`|

Pages with no markdown copy, and every normal browser request, pass through
to GitHub Pages unchanged.

## Deploy

The Worker has its own `package.json`, so Wrangler (and the esbuild it uses)
stays out of the site's dependencies.

```sh
cd workers/markdown
npm install            # once; installs Wrangler here only
npx wrangler login     # once
npm run deploy
```

The DNS records for `edwarddeaver.me` must be Proxied (orange cloud) for the
route to run.

## Keep the Worker to page requests (free plan)

The free plan allows 100,000 Worker requests a day, and every request on the
`edwarddeaver.me/*` route counts, including images, scripts and video. In the
Cloudflare dashboard (Workers Routes), add these routes with **Worker: None**;
the more specific route wins, so these requests go straight to GitHub Pages:

| Route                       | What it skips                 |
|-----------------------------|-------------------------------|
| `edwarddeaver.me/media/*`   | Videos, captions, thumbnails  |
| `edwarddeaver.me/_astro/*`  | Images, CSS and JS            |

Also set the `edwarddeaver.me/*` route's request limit failure mode to
**Fail open**. If the daily limit is ever reached, requests then go to GitHub
Pages instead of failing, and agents just get HTML until the count resets.

## Test

Ask for a post as markdown, the way an AI agent does, by sending
`Accept: text/markdown`:

```sh
curl -s -D - -H 'Accept: text/markdown' https://edwarddeaver.me/blog/exploring-webxr/ | head -15
```

The Worker answers with the post's `.md` copy. `Content-Location` names the
file it served, and `Vary: Accept` tells caches that HTML and markdown are
different responses for the same URL:

```
HTTP/2 200
content-type: text/markdown; charset=utf-8
content-location: /blog/exploring-webxr.md
vary: Accept

# Exploring WebXR

> Over the last few weeks I have been exploring the free and open source side of WebAR ...

- URL: https://edwarddeaver.me/blog/exploring-webxr/
- Published: 2023-08-06
```

The homepage serves `llms.txt` as markdown:

```sh
curl -sI -H 'Accept: text/markdown' https://edwarddeaver.me/ | grep -iE 'content-(type|location)'
# content-type: text/markdown; charset=utf-8
# content-location: /llms.txt
```

Browsers and other clients that don't ask for markdown still get HTML:

```sh
curl -sI https://edwarddeaver.me/blog/exploring-webxr/ | grep -i content-type
# content-type: text/html; charset=utf-8
```

If the markdown requests come back as `text/html` with no `content-location`,
the Worker isn't running on that route: check the routes above in the
Cloudflare dashboard.
