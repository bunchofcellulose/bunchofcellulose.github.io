/**
 * Page lifecycle for client scripts under `ClientRouter`.
 *
 * A bare script runs once, on the first load only. Every interaction here binds
 * on `astro:page-load` instead, and is handed an `AbortSignal` that fires when
 * the page is swapped out, so listeners added with `{ signal }` tear themselves
 * down and nothing accumulates across navigations.
 */

export type PageInit = (signal: AbortSignal) => void;

let controller: AbortController | undefined;
const inits: PageInit[] = [];

function run() {
  controller?.abort();
  controller = new AbortController();
  // Opt-in per page. Under ClientRouter the bundle stays loaded after leaving
  // an interactive page, so every navigation re-checks the flag.
  if (!document.body.classList.contains("interactive")) return;
  for (const init of inits) {
    try {
      init(controller.signal);
    } catch (error) {
      console.error(error);
    }
  }
}

let bound = false;

export function onPage(init: PageInit) {
  inits.push(init);
  if (bound) return;
  bound = true;
  document.addEventListener("astro:page-load", run);
  document.addEventListener("astro:before-swap", () => controller?.abort());

  // The same race ChartRuntime documents: if this bundle finishes executing
  // after the first `astro:page-load`, the listener alone would miss it. Run
  // once all modules have registered; a second run aborts the first, so every
  // init must be (and is) idempotent.
  if (document.readyState !== "loading") queueMicrotask(run);
}

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const hasFinePointer = () =>
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;
