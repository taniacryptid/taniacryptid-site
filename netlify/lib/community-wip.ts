import { page } from "./html.js";

// Kept apart from community.ts so the placeholder page never loads the database client,
// which keeps its function cold start short.
// Temporary placeholder while the Community page is being rebuilt.
// The full page (renderCommunity) and its saved content are kept for later.
export function renderCommunityWip() {
  return page({
    title: "Community · taniacryptid",
    description: "The Community page is a work in progress.",
    noindex: true,
    current: "/community",
    body: `<section class="intro">
  <p class="overline"><span class="ch">CH 03</span>Community</p>
  <h1>In progress</h1>
  <p class="tagline">Check back soon.</p>
</section>`,
  });
}
