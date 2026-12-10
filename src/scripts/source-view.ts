/**
 * Source view: press `\` (or the footer's "View source") and the page shows the
 * LaTeX it would have been typeset from — \title{…}, \section{…},
 * \begin{abstract} — drawn entirely in CSS from `html[data-source]` (see
 * global.css §16). Press `\` again, or Escape, to compile it back.
 *
 * The swap runs inside a view transition where the browser has one, so the page
 * cross-fades between its two states.
 */
import { onPage } from "./lifecycle";

const root = document.documentElement;

function set(on: boolean) {
  const apply = () => {
    root.toggleAttribute("data-source", on);
    document
      .querySelectorAll<HTMLButtonElement>("[data-source-toggle]")
      .forEach((b) => {
        b.setAttribute("aria-pressed", String(on));
        b.textContent = on ? "Compile" : "View source";
      });
  };
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  if (doc.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    doc.startViewTransition(apply);
  } else {
    apply();
  }
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

onPage((signal) => {
  // Each page opens compiled; source view is a moment, not a preference.
  root.removeAttribute("data-source");

  document.querySelectorAll<HTMLButtonElement>("[data-source-toggle]").forEach((b) => {
    b.addEventListener("click", () => set(!root.hasAttribute("data-source")), { signal });
  });

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (event.key === "\\") {
        event.preventDefault();
        set(!root.hasAttribute("data-source"));
      } else if (event.key === "Escape" && root.hasAttribute("data-source")) {
        set(false);
      }
    },
    { signal },
  );
});
