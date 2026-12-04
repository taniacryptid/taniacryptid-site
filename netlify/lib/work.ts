import { appsSection, type Apps } from "./apps.js";
import { page } from "./html.js";
import { LOCAL_TIMES, livestreamsSection, type Livestreams } from "./livestreams.js";

// Projects: one place for all the works. Apps lead, followed by the livestream and related works.
// Each part keeps its own saved document, edited together in the admin; their anchors (#apps, #livestreams)
// are where the old /apps, /work, /livestreams and /community URLs land.
export function renderProjects(streams: Livestreams, apps: Apps) {
  const body = `<section class="intro">
  <p class="overline"><span class="ch">CH 02</span></p>
  <h1>Projects</h1>
</section>

${appsSection(apps)}

${livestreamsSection(streams)}`;

  return page({
    title: "Projects · taniacryptid",
    description: "Apps, livestreams and related works by taniacryptid.",
    body,
    current: "/projects",
    foot: LOCAL_TIMES,
  });
}
