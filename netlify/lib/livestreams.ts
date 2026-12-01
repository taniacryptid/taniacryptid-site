import { marked } from "marked";
import { esc, page } from "./html.js";
import { list, loadPage, safeUrl, storePage, str } from "./pages.js";

// Everything on the Livestreams page that can be changed from the admin editor.
// The intro and notes accept Markdown links.
export type Livestreams = {
  tagline: string;
  intro: string;
  live: { on: boolean; title: string; url: string };              // manual "on air now" banner
  watchAt: { name: string; note: string; url: string }[];          // where I stream right now
  featured: { title: string; url: string; note: string };          // a replay; YouTube links play in the page
  listings: { start: string; title: string; where: string; url: string; note: string }[]; // start is an ISO date-time
  channels: { name: string; handle: string; url: string }[];       // my own channels
};

export const defaultLivestreams: Livestreams = {
  tagline: "Showcases, streams and the occasional 2 a.m. rerun.",
  intro: `These days I'm on air as part of my work at **Netlify**, hosting streams and showcases that put the community's work on screen. Upcoming broadcasts and replays land in the guide below.`,
  live: { on: false, title: "", url: "" },
  watchAt: [],
  featured: { title: "", url: "", note: "" },
  listings: [],
  channels: [
    { name: "YouTube", handle: "@taniacryptid", url: "https://www.youtube.com/@taniacryptid" },
    { name: "Instagram", handle: "@taniacryptid", url: "https://www.instagram.com/taniacryptid/" },
  ],
};

const isoTime = (v: unknown) => {
  const d = new Date(str(v, 40));
  return isNaN(d.getTime()) ? "" : d.toISOString();
};

// Normalise whatever the editor sends into a valid Livestreams document
export function cleanLivestreams(input: Partial<Livestreams>): Livestreams {
  const live = (input.live ?? {}) as Partial<Livestreams["live"]>;
  const f = (input.featured ?? {}) as Partial<Livestreams["featured"]>;
  return {
    tagline: str(input.tagline, 300),
    intro: str(input.intro, 10000),
    live: { on: live.on === true, title: str(live.title, 160), url: safeUrl(live.url) },
    watchAt: list<Livestreams["watchAt"][number]>(input.watchAt)
      .map((w) => ({ name: str(w?.name, 80), note: str(w?.note, 300), url: safeUrl(w?.url) }))
      .filter((w) => w.name || w.url)
      .slice(0, 12),
    featured: { title: str(f.title, 160), url: safeUrl(f.url), note: str(f.note, 1000) },
    listings: list<Livestreams["listings"][number]>(input.listings)
      .map((l) => ({ start: isoTime(l?.start), title: str(l?.title, 160), where: str(l?.where, 80), url: safeUrl(l?.url), note: str(l?.note, 500) }))
      .filter((l) => l.start && l.title)
      .slice(0, 100),
    channels: list<Livestreams["channels"][number]>(input.channels)
      .map((c) => ({ name: str(c?.name, 60), handle: str(c?.handle, 80), url: safeUrl(c?.url) }))
      .filter((c) => c.name && c.url)
      .slice(0, 12),
  };
}

export const getLivestreams = () => loadPage("livestreams", defaultLivestreams);
export const saveLivestreams = (l: Livestreams) => storePage("livestreams", l);

const md = (s: string) => marked.parse(s, { async: false }) as string;
const mdInline = (s: string) => marked.parseInline(s, { async: false }) as string;
const ext = (url: string) => (/^https?:/i.test(url) ? ` target="_blank" rel="noopener"` : "");

// youtube.com/watch?v=, youtu.be/, /live/, /shorts/ and /embed/ links all play in the page
export function youTubeId(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1] ?? "");
    }
    return /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

// Times are written in UTC here; a small script switches them to the visitor's own time zone
const UTC = { timeZone: "UTC" } as const;
const day = (d: Date) => d.toLocaleDateString("en-US", { ...UTC, weekday: "short", month: "short", day: "numeric" });
const clock = (d: Date) => d.toLocaleTimeString("en-US", { ...UTC, hour: "numeric", minute: "2-digit" });

// A stream counts as upcoming until two hours after it starts
const RUNTIME = 2 * 60 * 60 * 1000;

function listing(l: Livestreams["listings"][number], past: boolean) {
  const d = new Date(l.start);
  // A row rather than one big link, because notes can contain links of their own
  const title = l.url ? `<a href="${esc(l.url)}"${ext(l.url)}>${esc(l.title)}</a>` : esc(l.title);
  return `<li><div class="row">
    <b>${title}</b>
    <span class="sub"><span class="when"><time datetime="${l.start}" data-local="day">${day(d)}</time>, <time datetime="${l.start}" data-local="time">${clock(d)} UTC</time>${l.where ? ` · ${esc(l.where)}` : ""}</span>${l.note ? `<br>${mdInline(l.note)}` : ""}</span>
    ${l.url ? `<a class="go" href="${esc(l.url)}"${ext(l.url)} tabindex="-1" aria-hidden="true">${past ? "Replay" : "Watch"} →</a>` : ""}
  </div></li>`;
}

const linkRow = (name: string, sub: string, url: string) => {
  const inner = `<b>${esc(name)}</b>${sub ? `<span class="sub">${esc(sub)}</span>` : ""}${url ? `<span class="go">Visit →</span>` : ""}`;
  return `<li>${url ? `<a href="${esc(url)}"${ext(url)}>${inner}</a>` : `<div class="row">${inner}</div>`}</li>`;
};

// Switches listing times to the visitor's time zone
const LOCAL_TIMES = `<script>
document.querySelectorAll('time[data-local]').forEach(t => {
  const d = new Date(t.getAttribute('datetime'));
  t.textContent = t.dataset.local === 'day'
    ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
});
</script>`;

export function renderLivestreams(s: Livestreams) {
  const now = Date.now();
  const sorted = [...s.listings].sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = sorted.filter((l) => new Date(l.start).getTime() + RUNTIME > now);
  const past = sorted.filter((l) => new Date(l.start).getTime() + RUNTIME <= now).reverse().slice(0, 12);
  const yt = s.featured.url ? youTubeId(s.featured.url) : null;

  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 04</span>Late night listings</p>
  <h1>Livestreams</h1>
  ${s.tagline ? `<p class="tagline">${esc(s.tagline)}</p>` : ""}
  ${s.live.on ? `<a class="onair" href="${esc(s.live.url || (s.featured.url ? "#watch" : "#guide-h"))}"${ext(s.live.url)}><b>On air now</b>${s.live.title ? `<span>${esc(s.live.title)}</span>` : ""}<span>→</span></a>` : ""}
</section>

${s.intro ? `<div class="prose">${md(s.intro)}</div>` : ""}

${s.featured.url ? `<section class="section" id="watch" aria-labelledby="feat-h">
  <h2 id="feat-h">${esc(s.featured.title || "Featured")}</h2>
  ${yt
    ? `<div class="screen"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(s.featured.title || "Featured stream")}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
    : `<p><a class="btn" href="${esc(s.featured.url)}"${ext(s.featured.url)}>Watch ${esc(s.featured.title || "the replay")} →</a></p>`}
  ${s.featured.note ? `<p class="note">${mdInline(s.featured.note)}</p>` : ""}
</section>` : ""}

<section class="section" aria-labelledby="guide-h">
  <h2 id="guide-h">Coming up</h2>
  ${upcoming.length ? `<ol class="links">
    ${upcoming.map((l) => listing(l, false)).join("\n    ")}
  </ol>` : `<div class="empty"><p>Nothing on the schedule yet.</p></div>`}
</section>

${past.length ? `<section class="section" aria-labelledby="rerun-h">
  <h2 id="rerun-h">Past streams</h2>
  <ol class="links">
    ${past.map((l) => listing(l, true)).join("\n    ")}
  </ol>
</section>` : ""}

${s.watchAt.length ? `<section class="section" aria-labelledby="lineup-h">
  <h2 id="lineup-h">Where I stream</h2>
  <ul class="links">
    ${s.watchAt.map((w) => linkRow(w.name || w.url, w.note, w.url)).join("\n    ")}
  </ul>
</section>` : ""}

${s.channels.length ? `<section class="section" aria-labelledby="own-h">
  <h2 id="own-h">My channels</h2>
  <ul class="links">
    ${s.channels.map((c) => linkRow(c.name, c.handle, c.url)).join("\n    ")}
  </ul>
</section>` : ""}`;

  return page({
    title: "Livestreams · taniacryptid",
    description: s.tagline || "Livestreams and showcases with taniacryptid.",
    body,
    current: "/livestreams",
    foot: LOCAL_TIMES,
  });
}
