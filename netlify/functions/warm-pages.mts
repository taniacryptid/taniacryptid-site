import type { DeploySucceededEvent } from "@netlify/functions";

// Every deploy starts with an empty CDN cache, so the first visitor to each page would
// otherwise wait for a cold function. Once a deploy is live, request each server-rendered
// page so the CDN already has a copy ready.
const PAGES = ["/blog", "/about", "/community", "/livestreams", "/apps", "/api/posts?limit=3"];

export default {
  async deploySucceeded(event: DeploySucceededEvent) {
    // Only production matters to visitors; it is warmed at the site's main URL
    const { context, sslUrl } = event.deploy;
    if (context !== "production" || !sslUrl) return;
    const base = sslUrl;
    const results = await Promise.allSettled(
      PAGES.map((p) => fetch(new URL(p, base), { headers: { "User-Agent": "taniacryptid-cache-warmer" } })),
    );
    results.forEach((r, i) => {
      if (r.status === "rejected" || !r.value.ok) console.error(`Warm-up failed for ${PAGES[i]}`, r.status === "rejected" ? r.reason : r.value.status);
    });
  },
};
