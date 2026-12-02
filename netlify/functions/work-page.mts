import type { Config } from "@netlify/functions";
import { getApps } from "../lib/apps.js";
import { getLivestreams } from "../lib/livestreams.js";
import { pageHeaders } from "../lib/pages.js";
import { renderWork } from "../lib/work.js";

// Cached at the CDN until the Livestreams or Apps content is edited (the pages API purges those tags),
// and for an hour at most so streams move from "Coming up" to "Past streams" on their own
export default async () => {
  const [streams, apps] = await Promise.all([getLivestreams(), getApps()]);
  return new Response(renderWork(streams, apps), { headers: pageHeaders("work,livestreams,apps", 3600) });
};

export const config: Config = {
  path: ["/work", "/work/"],
};
