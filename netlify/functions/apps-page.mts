import type { Config } from "@netlify/functions";
import { getApps, renderApps } from "../lib/apps.js";
import { pageHeaders } from "../lib/pages.js";

// Cached at the CDN until the Apps page is edited; the pages API purges the "apps" tag on save
export default async () => new Response(renderApps(await getApps()), { headers: pageHeaders("apps") });

export const config: Config = {
  path: ["/apps", "/apps/"],
};
