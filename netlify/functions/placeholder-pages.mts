import type { Config } from "@netlify/functions";
import { pageHeaders } from "../lib/cache.js";
import { renderPlaceholder } from "../lib/placeholder.js";

// Monster takes, which is empty for now
export default async (req: Request) => {
  const path = new URL(req.url).pathname.replace(/\/$/, "");
  const html = renderPlaceholder(path);
  if (!html) return new Response("Not found", { status: 404 });
  return new Response(html, { headers: pageHeaders("placeholders") });
};

export const config: Config = {
  path: ["/takes", "/takes/"],
};
