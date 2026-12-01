import { marked } from "marked";
import { esc, page } from "./html.js";
import { list, loadPage, safeUrl, str } from "./pages.js";

// Everything on the Apps page that can be changed from the admin editor. The intro accepts Markdown.
export type Apps = {
  tagline: string;
  intro: string;
  apps: { name: string; url: string; description: string }[];
};

export const defaultApps: Apps = {
  tagline: "Other things I've made.",
  intro: "",
  apps: [],
};

// Normalise whatever the editor sends into a valid Apps document
export function cleanApps(input: Partial<Apps>): Apps {
  return {
    tagline: str(input.tagline, 300),
    intro: str(input.intro, 10000),
    apps: list<Apps["apps"][number]>(input.apps)
      .map((a) => ({ name: str(a?.name, 120), url: safeUrl(a?.url), description: str(a?.description, 500) }))
      .filter((a) => a.name || a.url)
      .slice(0, 60),
  };
}

export const getApps = () => loadPage("apps", defaultApps);

const md = (s: string) => marked.parse(s, { async: false }) as string;
const ext = (url: string) => (/^https?:/i.test(url) ? ` target="_blank" rel="noopener"` : "");
const host = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
};

export function renderApps(a: Apps) {
  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 06</span>Side projects</p>
  <h1>Apps</h1>
  ${a.tagline ? `<p class="tagline">${esc(a.tagline)}</p>` : ""}
</section>

${a.intro ? `<div class="prose" style="margin-bottom:40px">${md(a.intro)}</div>` : ""}

${a.apps.length ? `<ul class="links">
  ${a.apps.map((app) => {
    const inner = `<b>${esc(app.name || host(app.url) || app.url)}</b>${app.description ? `<span class="sub">${esc(app.description)}</span>` : ""}${app.url ? `<span class="go">${esc(host(app.url) || "Open")} →</span>` : ""}`;
    return `<li>${app.url ? `<a href="${esc(app.url)}"${ext(app.url)}>${inner}</a>` : `<div class="row">${inner}</div>`}</li>`;
  }).join("\n  ")}
</ul>` : `<div class="empty"><p>Nothing listed yet.</p></div>`}`;

  return page({
    title: "Apps · taniacryptid",
    description: a.tagline || "Apps made by taniacryptid.",
    body,
    current: "/apps",
  });
}
