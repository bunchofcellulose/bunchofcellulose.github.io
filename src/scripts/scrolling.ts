/**
 * Two small courtesies of reading.
 *
 * While the page is flicked through quickly, hover is suspended: the text
 * races under a still pointer, and every entry, abbreviation and date it
 * crossed would otherwise flicker through its hover state. Only fast, long
 * scrolls count (over TRAVEL px/ms, past DISTANCE px): slow or short scrolls
 * are someone reading, and switching hover off then broke their flow.
 * `html.is-scrolling` turns pointer events off in `main` until the page has
 * been still for a moment.
 *
 * Links that leave the site open in a new tab, so the paper stays open.
 */
import { onPage } from "./lifecycle";

const QUIET = 180;
/** Speed (px per ms) above which the reader is travelling, not reading. */
const TRAVEL = 2.2;
/** How far a burst must have gone before it counts as travelling. */
const DISTANCE = 450;

onPage((signal) => {
  const root = document.documentElement;
  let timer = 0;
  let lastY = window.scrollY;
  let lastT = performance.now();
  let burst = 0;
  let speed = 0;
  window.addEventListener(
    "scroll",
    () => {
      const now = performance.now();
      const dy = Math.abs(window.scrollY - lastY);
      const dt = Math.max(now - lastT, 1);
      lastY = window.scrollY;
      lastT = now;
      // A burst is scrolling with no pause longer than QUIET; its speed is
      // smoothed so one jumpy frame doesn't count as a flick.
      burst += dy;
      speed = speed * 0.6 + (dy / dt) * 0.4;
      if (burst > DISTANCE && speed > TRAVEL) root.classList.add("is-scrolling");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        root.classList.remove("is-scrolling");
        burst = 0;
        speed = 0;
      }, QUIET);
    },
    { passive: true, signal },
  );
  signal.addEventListener("abort", () => {
    window.clearTimeout(timer);
    root.classList.remove("is-scrolling");
  });

  // Off-site links and documents (a CV, a paper, a booklet) open in a new
  // tab, so the reader keeps their place here.
  for (const a of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (a.protocol !== "http:" && a.protocol !== "https:") continue;
    if (a.host === location.host) {
      if (!a.pathname.toLowerCase().endsWith(".pdf")) continue;
      a.target = "_blank";
      a.rel = "noopener";
      continue;
    }
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
});
