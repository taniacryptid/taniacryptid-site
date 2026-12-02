import { marked } from "marked";
import type { Post } from "./posts.js";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const fmtDate = (d: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

// Covers are stored as Blob keys; anything with a slash is treated as a ready-made URL
export const coverUrl = (cover: string, size: "card" | "cover") =>
  cover.includes("/") ? cover : `/img/${size}/${encodeURIComponent(cover)}`;

const catLink = (c: string) => `<a class="cat" href="/category/${encodeURIComponent(c)}">${esc(c)}</a>`;

// One row in a post list: date and categories, title, then the excerpt
export function card(p: Post) {
  const href = `/posts/${encodeURIComponent(p.slug)}`;
  return `<li>
  <p class="meta"><span class="date">${p.status === "published" ? fmtDate(p.publishedAt) : "Draft"}</span>${p.categories.length ? `<span class="cats">${p.categories.map(catLink).join("")}</span>` : ""}</p>
  <h3><a href="${href}">${esc(p.title)}</a></h3>
  ${p.excerpt ? `<p class="excerpt">${esc(p.excerpt)}</p>` : ""}
</li>`;
}

export const emptyState = (msg: string) => `<div class="empty"><p>${esc(msg)}</p></div>`;

// Main navigation for every page except the homepage. Contact lives in the footer.
const NAV = [
  ["/blog", "blog"],
  ["/about", "about"],
  ["/community", "community"],
  ["/livestreams", "livestreams"],
  ["/apps", "apps"],
] as const;

// Each page keeps its channel color from the homepage TV guide
const CHANNEL_COLOR: Record<string, string> = {
  "/blog": "var(--red)",
  "/about": "var(--mustard)",
  "/community": "var(--teal)",
  "/livestreams": "var(--pink)",
  "/contact": "var(--sky)",
  "/apps": "var(--green)",
};

export const BARS = `<div class="bars-top" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`;

// Nav pages are prerendered as soon as a page is idle, so a tap on a phone (which never hovers)
// is instant too. Every other internal link still prerenders on hover or touch.
const SPECULATION = `<script type="speculationrules">{"prerender":[{"urls":["/","/blog","/about","/community","/livestreams","/apps","/contact"],"eagerness":"eager"},{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/admin","/admin.html","/login","/login.html","/api/*","/uploads/*"]}}]},"eagerness":"moderate"}]}</script>`;

// The Latin files of the fonts every inner page shows first, fetched before the CSS asks for them
// so text renders in its real face instead of swapping in after a fallback.
const FONT_PRELOADS = ["instrument-sans-oedPibnr0SZe1Q", "pixelify-sans-v1TxGDR9Jn0Eiw", "vt323-p0ihIEF2isfFJU", "shrikhand-fR7T7bMJwrA4KR"]
  .map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`)
  .join("\n");

export function renderBody(md: string) {
  return marked.parse(md, { async: false }) as string;
}

export function page({ title, description, body, admin, current, head = "", foot = "", noindex }: {
  title: string; description?: string; body: string; admin?: boolean;
  current?: string;   // path of the nav item to mark as the current page
  head?: string;      // extra tags for <head>
  foot?: string;      // extra markup before </body>, e.g. a small script
  noindex?: boolean;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ""}
${noindex ? `<meta name="robots" content="noindex">` : ""}
<meta name="theme-color" content="#0a0d2c">
${FONT_PRELOADS}
<link rel="stylesheet" href="/css/fonts.css">
<link rel="stylesheet" href="/css/site.css">
${SPECULATION}
${head}
</head>
<body style="--c: ${CHANNEL_COLOR[current ?? ""] ?? "var(--red)"}">
${BARS}
<header class="masthead">
  <a class="brand" href="/">taniacryptid</a>
  <nav aria-label="Main">${NAV.map(([href, label]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
</header>
<main class="wrap">
${body}
</main>
<footer class="foot">© ${new Date().getFullYear()} taniacryptid · <a href="/contact">contact</a> · <a href="${admin ? "/admin" : "/login"}">${admin ? "admin" : "admin log in"}</a></footer>
${foot}
</body>
</html>`;
}
