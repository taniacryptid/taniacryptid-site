import { appsSection, type Apps } from "./apps.js";
import { page } from "./html.js";
import { LOCAL_TIMES, livestreamsSection, type Livestreams } from "./livestreams.js";

// The Work page leads with Apps, followed by a compact Livestreams section. Each part keeps its own editor in the admin,
// and its anchor (#livestreams, #apps) is where the old /livestreams and /apps URLs now land.
export function renderWork(streams: Livestreams, apps: Apps) {
  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 04</span>On the clock</p>
  <h1>Work</h1>
  <p class="tagline">Things I've built, and the shows I make.</p>
</section>

${appsSection(apps)}

${livestreamsSection(streams)}`;

  return page({
    title: "Work · taniacryptid",
    description: "Apps, livestreams and showcases by taniacryptid.",
    body,
    current: "/work",
    foot: LOCAL_TIMES,
  });
}
