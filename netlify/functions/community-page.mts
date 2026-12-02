import type { Config } from "@netlify/functions";
import { pageHeaders } from "../lib/cache.js";
import { renderCommunityWip } from "../lib/community-wip.js";

// Temporarily serves a blank work-in-progress page. To restore the full page, render
// renderCommunity(await getCommunity()) from ../lib/community.js again.
export default async () => new Response(renderCommunityWip(), { headers: pageHeaders("community") });

export const config: Config = {
  path: ["/community", "/community/"],
};
