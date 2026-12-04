import { marked } from "marked";
import { coverUrl, esc, page } from "./html.js";
import { list, loadPage, storePage, str } from "./pages.js";

// Everything on the About page that can be changed from the admin editor.
// Bio, directive text and log entries accept Markdown.
export type About = {
  tagline: string;
  photo: string | null;   // Blob key from /api/uploads; null shows the same photo as channel 02 on the homepage TV
  heading: string;
  bio: string;
  specs: { label: string; value: string }[];
  directives: { title: string; body: string }[];
  log: string[];
  signoffTitle: string;
  signoff: string;
  // Chapter select at the top of the page: each chapter is a cartridge on the shelf (up to 8)
  chapters: Chapter[];
};

export const CHAPTER_ICONS = ["star", "heart", "skull", "cat", "bolt", "moon", "ghost", "q"] as const;
export const CHAPTER_SHELLS = ["gray", "black", "purple", "blue", "green", "orange"] as const;
export type Chapter = {
  title: string;
  sub: string;    // small line under the title, like years or a place
  text: string;   // the chapter itself, in Markdown
  icon: (typeof CHAPTER_ICONS)[number];
  shell: (typeof CHAPTER_SHELLS)[number];
};

export const defaultAbout: About = {
  tagline: "",
  photo: null,
  heading: "My story",
  bio: `Hi, I'm Tania. Online I go by taniacryptid: part community builder, part story obsessive, part creature that comes out after dark to rewatch old movies.

I build spaces where people show up for each other. I run community programs, host showcases and livestreams, and spend a lot of time making sure the people doing cool things get seen.

Off the clock I'm pulled toward stories of every kind: late-night creature features, 80s action sequels, cozy games, comics and anything with a good robot in it. This site is my channel for all of it.`,
  specs: [],
  directives: [
    { title: "Build the community", body: "Run programs that help people find each other, learn together and ship things they're proud of. [See my projects](/projects)." },
    { title: "Put people on screen", body: "Host livestreams and showcases so great work gets the spotlight it deserves. [Tune in](/projects#livestreams)." },
    { title: "Collect good stories", body: "Watch, read and play widely, then write about what stuck. [Read the blog](/blog)." },
    { title: "Protect the vibes", body: "Keep every space kind, curious and a little bit weird. No exceptions." },
  ],
  log: [],
  signoffTitle: "I'll be back.",
  signoff: "You can follow me on socials to keep up with me. You can also reach out and say hello.",
  // Filled in below: chapter 1 is the page's photo, bio and directives, then starter chapters to rewrite
  chapters: [],
};

// Chapter 1 holds what used to be the whole page; the database migration builds the same thing from saved content
defaultAbout.chapters = [
  { title: "Hi, I'm Tania", sub: "Where it starts", icon: "star", shell: "gray",
    text: [
      "![Photo of taniacryptid](/img/about.jpg)",
      defaultAbout.bio,
      "### What I do\n\n" + defaultAbout.directives.map((d) => `- **${d.title}** ${d.body}`).join("\n"),
    ].join("\n\n") },
  { title: "Creature features", sub: "Late-night viewing", icon: "skull", shell: "black",
    text: "Rubber suits, practical effects and monsters with feelings. Rewatching old movies is my favorite way to end a day." },
  { title: "Shrimp is bugs", sub: "The tank", icon: "heart", shell: "orange",
    text: "I keep shrimp. They're tiny, busy and much more dramatic than you'd think." },
  { title: "Cozy games", sub: "Save point", icon: "cat", shell: "green",
    text: "Farming, decorating, wandering around. The games I come back to are the ones that feel like a warm room." },
  { title: "A good robot", sub: "Comics and sequels", icon: "bolt", shell: "blue",
    text: "80s action sequels, comics and anything with a good robot in it. Bonus points if the robot learns something." },
];

// Normalise whatever the editor sends into a valid About document
export function cleanAbout(input: Partial<About>): About {
  return {
    tagline: str(input.tagline, 300),
    photo: input.photo ? str(input.photo, 500) : null,
    heading: str(input.heading, 120) || defaultAbout.heading,
    bio: str(input.bio, 20000),
    specs: list<About["specs"][number]>(input.specs)
      .map((s) => ({ label: str(s?.label, 80), value: str(s?.value, 300) }))
      .filter((s) => s.label || s.value)
      .slice(0, 20),
    directives: list<About["directives"][number]>(input.directives)
      .map((d) => ({ title: str(d?.title, 120), body: str(d?.body, 2000) }))
      .filter((d) => d.title || d.body)
      .slice(0, 12),
    log: list<string>(input.log).map((e) => str(e, 2000)).filter(Boolean).slice(0, 30),
    signoffTitle: str(input.signoffTitle, 120) || defaultAbout.signoffTitle,
    signoff: str(input.signoff, 1000),
    chapters: list<Partial<Chapter>>(input.chapters)
      .map((c) => ({
        title: str(c?.title, 60),
        sub: str(c?.sub, 80),
        text: str(c?.text, 4000),
        icon: oneOf(c?.icon, CHAPTER_ICONS),
        shell: oneOf(c?.shell, CHAPTER_SHELLS),
      }))
      .filter((c) => c.title || c.text)
      .slice(0, 8),
  };
}

export const getAbout = () => loadPage("about", defaultAbout);
export const saveAbout = (about: About) => storePage("about", about);

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T =>
  allowed.includes(v as T) ? (v as T) : allowed[0];

const md = (s: string) => marked.parse(s, { async: false }) as string;
const mdInline = (s: string) => marked.parseInline(s, { async: false }) as string;
const DEFAULT_PHOTO = "/img/about.jpg";

export function renderAbout(a: About) {
  // Without an uploaded photo, fall back to the "about" shot that plays on the homepage TV
  const photo = a.photo ? coverUrl(a.photo, "card") : DEFAULT_PHOTO;

  const chapters = a.chapters ?? [];
  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 01</span></p>
  <h1>${esc(a.heading)}</h1>
  ${a.tagline ? `<p class="tagline">${esc(a.tagline)}</p>` : ""}
</section>

${chapters.length ? renderChapters(chapters) : ""}

${chapters.length ? "" : `<img class="portrait" src="${esc(photo)}" width="360" height="270" alt="Photo of taniacryptid">

<div class="prose">${md(a.bio)}</div>

${a.specs.length ? `<dl class="facts">
  ${a.specs.map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd>`).join("\n  ")}
</dl>` : ""}

${a.directives.length ? `<section class="section" aria-labelledby="dir-h">
  <h2 id="dir-h">What I do</h2>
  <ol class="plain">
    ${a.directives.map((d) => `<li>${d.title ? `<h3>${esc(d.title)}</h3>` : ""}${d.body ? `<p>${mdInline(d.body)}</p>` : ""}</li>`).join("\n    ")}
  </ol>
</section>` : ""}

${a.log.length ? `<section class="section" aria-labelledby="log-h">
  <h2 id="log-h">Notes</h2>
  <ol class="plain">
    ${a.log.map((e) => `<li>${mdInline(e)}</li>`).join("\n    ")}
  </ol>
</section>` : ""}`}

<section class="section" aria-labelledby="bye-h">
  <h2 id="bye-h">${esc(a.signoffTitle)}</h2>
  ${a.signoff ? `<p>${mdInline(a.signoff)}</p>` : ""}
  <p><a class="btn" href="/contact">Say hello</a></p>
</section>`;

  return page({
    head: chapters.length ? `<link rel="stylesheet" href="/css/chapter-select.css">` : "",
    foot: chapters.length ? `<script type="module" src="/js/chapter-select.js"></script>` : "",
    title: "My story · taniacryptid",
    description: a.tagline || "About taniacryptid — community builder and shrimpkeeper.",
    body,
    current: "/my-story",
  });
}


// The chapter select: a pixel room drawn with WebGPU by /js/chapter-select.js. The chapters travel as
// JSON (with their Markdown already rendered); a plain list stands in when JavaScript is off.
function renderChapters(chapters: Chapter[]) {
  const data = chapters.map((c) => ({ title: c.title, sub: c.sub, icon: c.icon, shell: c.shell, html: md(c.text) }));
  // "<" is escaped so nothing in a chapter can close the script tag early
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<section class="cs" id="chapter-select" aria-label="Chapter select">
  <div id="cs-stage">
    <canvas id="cs-canvas" aria-hidden="true"></canvas>
    <div id="cs-crt" aria-hidden="true">
      <div class="scr offwrap"><div class="off">INSERT CARTRIDGE</div></div>
      <div class="scr on"><div class="crt-ch" id="cs-crt-ch"></div><div class="crt-ttl" id="cs-crt-title"></div><div class="crt-sub" id="cs-crt-sub"></div><div class="crt-start">&#9654; PRESS START</div></div>
    </div>
    <div id="cs-msg"></div>
  </div>
  <div id="cs-buttons" role="group" aria-label="Chapters"></div>
  <article id="cs-manual" aria-live="polite"><h3>CH 01 · ${esc(chapters[0].title)}</h3><div class="cs-text">${data[0].html}</div></article>
  <noscript><ol class="plain" start="2">${chapters.slice(1).map((c) => `<li><h3>${esc(c.title)}</h3>${c.sub ? ` <span class="when">${esc(c.sub)}</span>` : ""}<div>${md(c.text)}</div></li>`).join("")}</ol></noscript>
  <script type="application/json" id="cs-data">${json}</script>
</section>`;
}
