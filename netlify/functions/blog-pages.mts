import type { Config, Context } from "@netlify/functions";
import { getAdmin } from "../lib/auth.js";
import { cdnHeaders } from "../lib/cache.js";
import { card, catLink, coverUrl, emptyState, esc, fmtDate, page, renderBody } from "../lib/html.js";
import { getBySlug, listPublished } from "../lib/posts.js";

const html = (body: string, status = 200, cache = true) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Cached at the CDN until a post changes; the posts API purges the "posts" tag on every write
      ...(cache
        ? cdnHeaders("posts")
        : { "Cache-Control": "private, no-store" }),
    },
  });

// Banner on the blog index: the shrimp's tank, a WebGPU pixel scene drawn by /js/shrimp-desk.js.
// Purely decorative, so the posts never depend on it; a short note stands in without WebGPU.
const shrimpDesk = `<section class="sd" aria-label="Blog banner">
  <div id="sd-stage">
    <canvas id="sd-canvas" tabindex="0" role="img" aria-label="A wide planted aquarium in a dark wood stand: an emerald green shrimp wearing clear glasses sits on a river rock writing BLOG in a small notepad, while little red fish swim past red lotus leaves and sword plants"></canvas>
    <div id="sd-msg"></div>
  </div>
  <p class="hint">Click the shrimp to say hi.</p>
</section>`;

async function blogIndex(category?: string) {
  const list = await listPublished({ category });
  const all = category ? await listPublished() : list;
  const cats = [...new Set(all.flatMap((p) => p.categories))].sort((a, b) => a.localeCompare(b));
  const chips = cats.length
    ? `<nav class="filters blog-tags" aria-label="Filter by tag"><span class="label">Tags</span><a href="/blog"${category ? "" : ' aria-current="page"'}>All</a>${cats
        .map((c) => `<a href="/category/${encodeURIComponent(c)}"${c === category ? ' aria-current="page"' : ""}>${esc(c)}</a>`)
        .join("")}</nav>`
    : "";
  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 02</span>${category ? "Filed under" : ""}</p>
  <h1>${category ? esc(category) : "Blog"}</h1>
</section>
${category ? "" : shrimpDesk}
${chips}
${list.length ? `<ol class="posts">${list.map(card).join("")}</ol>` : emptyState(category ? "Nothing filed here yet." : "No posts yet.")}`;
  return page({
    title: category ? `${category} · taniacryptid blog` : "Blog · taniacryptid",
    description: "Posts and notes from taniacryptid.",
    head: category ? "" : `<link rel="stylesheet" href="/css/shrimp-desk.css">`,
    foot: category ? "" : `<script type="module" src="/js/shrimp-desk.js"></script>`,
    body,
    current: "/blog",
  });
}

const decode = (s = "") => {
  try { return decodeURIComponent(s); } catch { return s; }
};

export default async (req: Request, context: Context) => {
  const { pathname } = new URL(req.url);

  if (pathname === "/blog" || pathname === "/blog/") return html(await blogIndex());

  if (context.params.name) return html(await blogIndex(decode(context.params.name)));

  const post = await getBySlug(decode(context.params.slug));
  // Drafts are only visible to admins, and those views are never cached
  const isDraft = post?.status !== "published";
  const admin = isDraft ? await getAdmin() : null;
  if (!post || (isDraft && !admin)) {
    return html(page({ title: "Not found · taniacryptid", body: emptyState("That post doesn’t exist."), current: "/blog" }), 404, false);
  }

  const body = `<article class="post">
  <a class="back" href="/blog">← All posts</a>
  ${isDraft ? `<p class="draft-flag">Draft preview — only admins can see this. <a href="/admin#edit=${post.id}">Edit</a></p>` : ""}
  <h1>${esc(post.title)}</h1>
  <p class="meta"><span class="date">${isDraft ? "Not published yet" : fmtDate(post.publishedAt)}</span>${post.categories.length ? `<span class="cats">${post.categories.map(catLink).join("")}</span>` : ""}</p>
  ${post.coverImage ? `<img class="cover" src="${coverUrl(post.coverImage, "cover")}" alt="">` : ""}
  <div class="prose">${renderBody(post.body)}</div>
</article>`;

  return html(page({ title: `${post.title} · taniacryptid`, description: post.excerpt, body, admin: !!admin, current: "/blog" }), 200, !isDraft);
};

export const config: Config = {
  path: ["/blog", "/blog/", "/posts/:slug", "/category/:name"],
};
