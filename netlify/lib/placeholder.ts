import { page } from "./html.js";

// Pages that are still empty. Kept free of database imports so they start up fast.
// To fill one in, replace its body here (or give it its own editor later).
const PLACEHOLDERS: Record<string, { title: string; ch: string }> = {
  "/takes": { title: "Monster takes", ch: "CH 04" },
};

export const PLACEHOLDER_PATHS = Object.keys(PLACEHOLDERS);

export function renderPlaceholder(path: string) {
  const p = PLACEHOLDERS[path];
  if (!p) return null;
  return page({
    title: `${p.title} · taniacryptid`,
    noindex: true,
    current: path,
    body: `<section class="intro">
  <p class="overline"><span class="ch">${p.ch}</span></p>
  <h1>${p.title}</h1>
  <p class="tagline">Coming soon.</p>
</section>`,
  });
}
