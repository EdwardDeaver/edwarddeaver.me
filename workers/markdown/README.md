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

```sh
cd workers/markdown
npx wrangler login     # once
npx wrangler deploy
```

The DNS records for `edwarddeaver.me` must be Proxied (orange cloud) for the
route to run.

## Keep video requests out of the Worker

The free plan allows 100,000 Worker requests a day, and every request on the
route counts. In the Cloudflare dashboard, add a Workers Route for
`edwarddeaver.me/media/*` with **Worker: None**; the more specific route wins.

## Test

```sh
curl -sI -H 'Accept: text/markdown' https://edwarddeaver.me/blog/exploring-webxr/ | grep -i content-type
# content-type: text/markdown; charset=utf-8
curl -sI https://edwarddeaver.me/blog/exploring-webxr/ | grep -i content-type
# content-type: text/html; charset=utf-8
```
