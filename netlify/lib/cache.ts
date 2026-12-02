// CDN caching shared by every public page. Kept free of database imports so pages that
// don't need data (like the Community placeholder) start up fast.
//
// Pages stay cached until an admin save purges their tag. After max-age, the CDN keeps serving
// the cached copy for up to a week while it refreshes in the background, so a visitor never
// waits on a cold function just because nobody opened the page for a while.
export const STALE_WHILE_REVALIDATE = 604800; // one week

export const cdnHeaders = (tag: string, maxAge = 86400) => ({
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Netlify-CDN-Cache-Control": `public, durable, max-age=${maxAge}, stale-while-revalidate=${STALE_WHILE_REVALIDATE}`,
  "Netlify-Cache-Tag": tag,
});

export const pageHeaders = (tag: string, maxAge = 86400) => ({
  "Content-Type": "text/html; charset=utf-8",
  ...cdnHeaders(tag, maxAge),
});
