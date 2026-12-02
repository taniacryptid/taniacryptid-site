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
};

export const defaultAbout: About = {
  tagline: "Community builder and shrimpkeeper. Sent back to make the internet friendlier.",
  photo: null,
  heading: "Target identified",
  bio: `Hi, I'm Tania. Online I go by taniacryptid: part community builder, part story obsessive, part creature that comes out after dark to rewatch old movies.

I build spaces where people show up for each other. I run community programs, host showcases and livestreams, and spend a lot of time making sure the people doing cool things get seen.

Off the clock I'm pulled toward stories of every kind: late-night creature features, 80s action sequels, cozy games, comics and anything with a good robot in it. This site is my channel for all of it.`,
  specs: [
    { label: "Designation", value: "taniacryptid" },
    { label: "Primary function", value: "Community builder" },
    { label: "Secondary function", value: "Fan of stories" },
    { label: "Companion unit", value: "CRT Buddy, model CH-03" },
    { label: "Threat level", value: "Low. Extremely friendly." },
  ],
  directives: [
    { title: "Build the community", body: "Run programs that help people find each other, learn together and ship things they're proud of. [See the programs](/community)." },
    { title: "Put people on screen", body: "Host livestreams and showcases so great work gets the spotlight it deserves. [Tune in](/work#livestreams)." },
    { title: "Collect good stories", body: "Watch, read and play widely, then write about what stuck. [Read the blog](/blog)." },
    { title: "Protect the vibes", body: "Keep every space kind, curious and a little bit weird. No exceptions." },
  ],
  log: [
    "Grew up on channel-surfing, rented tapes and staying up way too late for the creature feature. Still do.",
    "Learned that the best part of any story is the people you share it with. Started building places to share them.",
    "Built a little CRT friend named Buddy to keep watch over the homepage. Buddy has opinions.",
    "Current status: online, caffeinated, looking for the next great story.",
  ],
  signoffTitle: "I'll be back.",
  signoff: "Usually with a new post, a new stream or a new thing to show off. Until then, come say hello.",
};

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
  };
}

export const getAbout = () => loadPage("about", defaultAbout);
export const saveAbout = (about: About) => storePage("about", about);

const md = (s: string) => marked.parse(s, { async: false }) as string;
const mdInline = (s: string) => marked.parseInline(s, { async: false }) as string;
const DEFAULT_PHOTO = "/img/about.jpg";

export function renderAbout(a: About) {
  // Without an uploaded photo, fall back to the "about" shot that plays on the homepage TV
  const photo = a.photo ? coverUrl(a.photo, "card") : DEFAULT_PHOTO;

  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 01</span>About</p>
  <h1>${esc(a.heading)}</h1>
  ${a.tagline ? `<p class="tagline">${esc(a.tagline)}</p>` : ""}
</section>

<img class="portrait" src="${esc(photo)}" width="360" height="270" alt="Photo of taniacryptid">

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
</section>` : ""}

<section class="section" aria-labelledby="bye-h">
  <h2 id="bye-h">${esc(a.signoffTitle)}</h2>
  ${a.signoff ? `<p>${mdInline(a.signoff)}</p>` : ""}
  <p><a class="btn" href="/contact">Say hello</a></p>
</section>`;

  return page({
    title: "About · taniacryptid",
    description: a.tagline || "About taniacryptid — community builder and shrimpkeeper.",
    body,
    current: "/about",
  });
}
