import { marked } from "marked";
import { esc } from "./html.js";
import { list, loadPage, safeUrl, str } from "./pages.js";

// Everything on the Apps page that can be changed from the admin editor. The intro accepts Markdown.
export type Apps = {
  tagline: string;
  intro: string;
  apps: { name: string; url: string; description: string; image?: string }[];
};

export const defaultApps: Apps = {
  tagline: "I love tinkering with the latest tools and sharing workflows I've learned from them. Below are some of my featured apps you can check out now.",
  intro: "",
  apps: [
    { name: "Cozy Canvas", url: "https://cozy-canvas.netlify.app/", description: "A cozy studio for drawing pixel art from your own reference photos, from 8×8 icons to 64×64 sprites, with frame-by-frame animation.", image: "https://d33wubrfki0l68.cloudfront.net/6b11b39637aeb44db442b5bf/screenshot_2026-12-03-18-23-37-0000_vczu9kxt1sjuuasf7ff3gdnsa.webp" },
    { name: "The Filter Feed", url: "https://thefilterfeed.netlify.app/", description: "A pixel-art community aquarium you can feed, plus field notes from a home fishkeeping log.", image: "https://d33wubrfki0l68.cloudfront.net/6ac03ac23d3ab20008b6c4ad/screenshot_2026-10-02-23-14-34-0000.webp" },
    { name: "Template Studio", url: "https://live-template-generator.netlify.app/", description: "Make your own scene: action-poster graphics for livestreams, workshops and video.", image: "https://d33wubrfki0l68.cloudfront.net/6affa827e50b41180e098950/screenshot_2026-11-20-01-54-14-0000.webp" },
  ],
};

// Normalise whatever the editor sends into a valid Apps document
export function cleanApps(input: Partial<Apps>): Apps {
  return {
    tagline: str(input.tagline, 300),
    intro: str(input.intro, 10000),
    apps: list<Apps["apps"][number]>(input.apps)
      .map((a) => ({ name: str(a?.name, 120), url: safeUrl(a?.url), description: str(a?.description, 500), image: safeUrl(a?.image) }))
      .filter((a) => a.name || a.url)
      .slice(0, 60),
  };
}

export const getApps = () => loadPage("apps", defaultApps);

const md = (s: string) => marked.parse(s, { async: false }) as string;
const ext = (url: string) => (/^https?:/i.test(url) ? ` target="_blank" rel="noopener"` : "");
// Screenshots go through the Image CDN so every card gets a small, card-sized WebP
const thumb = (url: string) => `/.netlify/images?url=${encodeURIComponent(url)}&w=680&h=425&fit=cover&position=top&fm=webp`;
const host = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
};

// The first part of the Projects page: a gallery of app cards. Each card opens with a "title card"
// (its number and first letter) tinted in one of the site's channel colors, cycling through them.
const TINTS = ["var(--red)", "var(--mustard)", "var(--teal)", "var(--pink)", "var(--sky)", "var(--green)"];

export function appsSection(a: Apps) {
  return `<section class="part" id="apps" aria-labelledby="apps-h">
<header class="part-head">
  <p class="overline">What I've built</p>
  <h2 id="apps-h">Apps</h2>
  ${a.tagline ? `<p class="tagline">${esc(a.tagline)}</p>` : ""}
</header>

${a.intro ? `<div class="prose" style="margin-bottom:32px">${md(a.intro)}</div>` : ""}

${a.apps.length ? `<ul class="gallery">
  ${a.apps.map((app, i) => {
    const name = app.name || host(app.url) || app.url;
    const num = `<span class="num">${String(i + 1).padStart(2, "0")}</span>`;
    const tile = app.image
      ? `<span class="tile shot">${num}<img src="${esc(thumb(app.image))}" alt="" loading="lazy" decoding="async" width="680" height="425"></span>`
      : `<span class="tile" aria-hidden="true">${num}<span class="mono">${esc([...name][0] ?? "")}</span></span>`;
    const inner = `${tile}
      <span class="body"><b>${esc(name)}</b>${app.description ? `<span class="sub">${esc(app.description)}</span>` : ""}${app.url ? `<span class="go">${esc(host(app.url) || "Open")} →</span>` : ""}</span>`;
    return `<li style="--tint: ${TINTS[i % TINTS.length]}">${app.url ? `<a href="${esc(app.url)}"${ext(app.url)}>${inner}</a>` : `<div class="card">${inner}</div>`}</li>`;
  }).join("\n  ")}
</ul>` : `<div class="empty"><p>Nothing listed yet.</p></div>`}
</section>`;
}
