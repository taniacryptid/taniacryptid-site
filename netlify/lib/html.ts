import { marked } from "marked";
import type { Post } from "./posts.js";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const fmtDate = (d: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

// Covers are stored as Blob keys; anything with a slash is treated as a ready-made URL
export const coverUrl = (cover: string, size: "card" | "cover") =>
  cover.includes("/") ? cover : `/img/${size}/${encodeURIComponent(cover)}`;

export const catLink = (c: string) => `<a class="cat" href="/category/${encodeURIComponent(c)}">${esc(c)}</a>`;

// One row in a post list: date, title, excerpt, then its tags in a quiet row underneath
export function card(p: Post) {
  const href = `/posts/${encodeURIComponent(p.slug)}`;
  return `<li>
  <p class="date">${p.status === "published" ? fmtDate(p.publishedAt) : "Draft"}</p>
  <h3><a href="${href}">${esc(p.title)}</a></h3>
  ${p.excerpt ? `<p class="excerpt">${esc(p.excerpt)}</p>` : ""}
  ${p.categories.length ? `<p class="cats">${p.categories.map(catLink).join("")}</p>` : ""}
</li>`;
}

export const emptyState = (msg: string) => `<div class="empty"><p>${esc(msg)}</p></div>`;

// Main navigation for every page except the homepage. Contact lives in the footer.
// Labels and paths live here, so a section can be renamed in one place.
export const NAV = [
  ["/my-story", "my story"],
  ["/blog", "blog"],
  ["/projects", "projects"],
  ["/takes", "monster takes"],
] as const;

// Each page keeps its channel color from the homepage TV guide
const CHANNEL_COLOR: Record<string, string> = {
  "/projects": "var(--teal)",
  "/blog": "var(--red)",
  "/my-story": "var(--mustard)",
  "/takes": "var(--green)",
  "/contact": "var(--sky)",
};

export const BARS = `<div class="bars-top" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`;

// Nav pages are prerendered as soon as a page is idle, so a tap on a phone (which never hovers)
// is instant too. Every other internal link still prerenders on hover or touch.
const SPECULATION = `<script type="speculationrules">{"prerender":[{"urls":["/","/my-story","/blog","/projects","/takes","/contact"],"eagerness":"eager"},{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/admin","/admin.html","/login","/login.html","/api/*","/uploads/*"]}}]},"eagerness":"moderate"}]}</script>`;

// The Latin files of the fonts every inner page shows first, fetched before the CSS asks for them
// so text renders in its real face instead of swapping in after a fallback.
const FONT_PRELOADS = ["instrument-sans-oedPibnr0SZe1Q", "archivo-700", "jetbrains-mono-400", "pixelify-sans-v1TxGDR9Jn0Eiw"]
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
<meta name="theme-color" content="#04050b">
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
