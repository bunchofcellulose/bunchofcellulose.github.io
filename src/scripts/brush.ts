/**
 * Linked highlighting between a figure and its caption.
 *
 * Inside any `[data-brush-group]`, elements that share a `data-brush` key are
 * one thing shown twice — a collage panel and its "(a)" in the caption.
 * Hovering or focusing either marks
 * both with `.is-brushed` and the group with `.is-brushing`, and the CSS
 * (global.css §16.4) quiets everything else in the figure.
 */
import { onPage } from "./lifecycle";

onPage((signal) => {
  for (const group of document.querySelectorAll<HTMLElement>("[data-brush-group]")) {
    const members = [...group.querySelectorAll<HTMLElement | SVGElement>("[data-brush]")];

    const set = (key: string | null) => {
      group.classList.toggle("is-brushing", key !== null);
      for (const m of members) m.classList.toggle("is-brushed", m.dataset.brush === key);
    };

    const keyOf = (event: Event) =>
      (event.target as Element | null)?.closest?.<HTMLElement>("[data-brush]")?.dataset.brush ??
      null;

    group.addEventListener("pointerover", (e) => set(keyOf(e)), { signal });
    group.addEventListener("pointerleave", () => set(null), { signal });
    group.addEventListener("focusin", (e) => set(keyOf(e)), { signal });
    group.addEventListener("focusout", () => set(null), { signal });
  }
});
