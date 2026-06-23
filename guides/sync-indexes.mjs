#!/usr/bin/env node
// Regenerates the guides indexes from guides/guides.json so they never drift.
//
//   node guides/sync-indexes.mjs
//
// It rewrites only the regions between <!-- AUTO:<name>:start --> ... :end -->
// markers (and the text of any element marked data-auto="count") in:
//   - the hub:           guides/index.html        (cards, chips, count, jsonld)
//   - each per-app page:  guides/<app>/index.html  (cards, count, jsonld)
// Everything else in those files is hand-authored and left untouched. The
// article pages themselves are never touched — only the lists that point to them.
//
// Source of truth: guides/guides.json. Add an article there, run this, done.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const GUIDES = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(GUIDES, "guides.json"), "utf8"));
const { site, apps, articles } = manifest;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const humanDate = (iso) => { const [y, m, d] = iso.split("-"); return `${MONTHS[+m - 1]} ${+d}, ${y}`; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const plural = (n) => `${n} article${n === 1 ? "" : "s"}`;

function cardHTML(a) {
  const app = apps[a.app];
  if (!app) throw new Error(`article "${a.slug}" references unknown app "${a.app}"`);
  return [
    `<li>`,
    `  <a class="guide-card reveal" href="/guides/${a.app}/${a.slug}/" aria-label="Read: ${esc(a.title)}">`,
    `    <div class="guide-card__meta">`,
    `      <span class="tag"><img class="tag__logo" src="${app.logo}" alt="" />${esc(app.name)}</span>`,
    `      <span class="date">Published <time datetime="${a.date}">${humanDate(a.date)}</time></span>`,
    `      <span class="dot">·</span>`,
    `      <span class="read">${a.readMinutes} min read</span>`,
    `    </div>`,
    `    <h2 class="guide-card__title">${esc(a.title)}</h2>`,
    `    <p class="guide-card__excerpt">${esc(a.excerpt)}</p>`,
    `    <span class="guide-card__go">Read the guide <span class="guide-card__arrow">→</span></span>`,
    `  </a>`,
    `</li>`,
  ].join("\n");
}

const chipHTML = (key) =>
  `<a class="tag" href="/guides/${key}/"><img class="tag__logo" src="${apps[key].logo}" alt="" />${esc(apps[key].name)} guides →</a>`;

function scriptTag(obj) {
  return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
}
const howToRef = (a) => ({ "@type": "HowTo", name: a.title, url: `${site}/guides/${a.app}/${a.slug}/`, datePublished: a.date });

function hubJsonLd(list) {
  return scriptTag({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Guides — everydayapps",
    url: `${site}/guides/`,
    description: "Step-by-step how-to guides for every everyday app.",
    isPartOf: { "@type": "WebSite", name: "everydayapps", url: `${site}/` },
    hasPart: list.map(howToRef),
  });
}
function appJsonLd(key, list) {
  const app = apps[key];
  return scriptTag({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${app.name} guides — everydayapps`,
    url: `${site}/guides/${key}/`,
    description: `How-to guides for ${app.name}.`,
    about: { "@type": "SoftwareApplication", name: app.name, applicationCategory: app.category === "business" ? "BusinessApplication" : "LifestyleApplication", url: app.url },
    isPartOf: { "@type": "WebSite", name: "everydayapps", url: `${site}/` },
    hasPart: list.map(howToRef),
  });
}

// Replace the body between <!-- AUTO:name:start --> and :end -->, re-indenting
// each generated line to the marker's own indentation.
function replaceRegion(src, name, inner, file) {
  const start = `<!-- AUTO:${name}:start -->`;
  const end = `<!-- AUTO:${name}:end -->`;
  const si = src.indexOf(start);
  const ei = src.indexOf(end);
  if (si < 0 || ei < 0) throw new Error(`${file}: missing AUTO:${name} markers — add them or recreate the page from the template`);
  const indent = src.slice(src.lastIndexOf("\n", si) + 1, si);
  const body = inner.split("\n").map((l) => (l ? indent + l : l)).join("\n");
  return src.slice(0, si + start.length) + "\n" + body + "\n" + indent + src.slice(ei);
}
const replaceCount = (src, n) => src.replace(/(data-auto="count">)[^<]*(<)/g, `$1${plural(n)}$2`);

function writeIfChanged(file, next) {
  const prev = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (prev === next) { console.log(`  =  ${file.replace(GUIDES + "/", "guides/")} (unchanged)`); return; }
  writeFileSync(file, next);
  console.log(`  ✓  ${file.replace(GUIDES + "/", "guides/")}`);
}

const sorted = [...articles].sort(byDateDesc);
const appsWithArticles = Object.keys(apps).filter((k) => sorted.some((a) => a.app === k));

console.log(`Syncing ${sorted.length} article(s) across ${appsWithArticles.length} app(s)…`);

// ---- hub: guides/index.html ----
const hubFile = join(GUIDES, "index.html");
let hub = readFileSync(hubFile, "utf8");
hub = replaceRegion(hub, "cards", sorted.map(cardHTML).join("\n"), "guides/index.html");
hub = replaceRegion(hub, "chips", appsWithArticles.map(chipHTML).join("\n"), "guides/index.html");
hub = replaceRegion(hub, "jsonld", hubJsonLd(sorted), "guides/index.html");
hub = replaceCount(hub, sorted.length);
writeIfChanged(hubFile, hub);

// ---- per-app: guides/<app>/index.html ----
for (const key of appsWithArticles) {
  const list = sorted.filter((a) => a.app === key);
  const file = join(GUIDES, key, "index.html");
  if (!existsSync(file)) {
    console.log(`  !  guides/${key}/index.html missing — create it from the skill's app-index template, then re-run`);
    continue;
  }
  let html = readFileSync(file, "utf8");
  html = replaceRegion(html, "cards", list.map(cardHTML).join("\n"), `guides/${key}/index.html`);
  html = replaceRegion(html, "jsonld", appJsonLd(key, list), `guides/${key}/index.html`);
  html = replaceCount(html, list.length);
  writeIfChanged(file, html);
}
console.log("Done.");
