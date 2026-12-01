import type { Config } from "@netlify/functions";
import { renderCommunityWip } from "../lib/community.js";
import { pageHeaders } from "../lib/pages.js";

// Temporarily serves a blank work-in-progress page. To restore the full page, render
// renderCommunity(await getCommunity()) from ../lib/community.js again.
export default async () => new Response(renderCommunityWip(), { headers: pageHeaders("community") });

export const config: Config = {
  path: ["/community", "/community/"],
};
