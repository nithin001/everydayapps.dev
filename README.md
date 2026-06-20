# everydayapps

Landing page for **everydayapps** — small apps that solve everyday problems, simply. Each does one thing well and nudges you at the right moment.

**Live:** https://everydayapps.dev · **Contact:** hello@everydayapps.dev

## What's here

`index.html` — a self-contained page with no build step, no dependencies, no framework. Alongside it sit the static brand assets, all derived from the logo:

- `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` — full favicon set
- `site.webmanifest` — PWA / Android metadata
- `og-image.png` — 1200×630 social share card (Open Graph / Twitter)

Open `index.html` directly in a browser, or serve the folder with any static server.

```sh
# preview locally (optional)
python3 -m http.server 8000
# → http://localhost:8000
```

## Hosting (GitHub Pages)

Served as-is from the default branch. `.nojekyll` tells Pages to skip Jekyll and serve the files unchanged. To use the custom domain, add a `CNAME` file (GitHub creates this automatically when you set the custom domain under **Settings → Pages**).
