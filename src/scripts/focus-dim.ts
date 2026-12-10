/**
 * Focus by subtraction: the entry under the pointer stays in ink and its
 * neighbours step back to 45%.
 *
 * Done here rather than with `:has(:hover)` because hover is momentary: the
 * pointer crossing the gap between two entries — which happens constantly
 * while scrolling, as the text slides under a still pointer — hovered nothing,
 * so every entry brightened and then dimmed again. Here the focused entry
 * holds until the pointer reaches another entry or leaves the list, so moving
 * through a list is one steady hand-over, never a flash.
 */
import { onPage } from "./lifecycle";

/** Each list, and which of its children count as entries. */
const LISTS: [list: string, entry: string][] = [
  [".itemlist", ":scope > li"],
  [".worklist", ":scope > li"],
  [".introduction__prose", ":scope > p"],
  [".plates:not(.plates--sheet)", ":scope > .plate"],
  [".linklist", ":scope > .linklist__row"],
  [".faqlist", ":scope > *"],
  [".table-wrap tbody", ":scope > tr"],
];

onPage((signal) => {
  for (const [listSel, entrySel] of LISTS) {
    for (const list of document.querySelectorAll<HTMLElement>(`main ${listSel}`)) {
      const entries = new Set(list.querySelectorAll<HTMLElement>(entrySel));
      if (entries.size < 2) continue;
      list.classList.add("dims");
      let current: HTMLElement | null = null;

      const focus = (entry: HTMLElement | null) => {
        if (entry === current) return;
        current?.classList.remove("is-focus");
        current = entry;
        current?.classList.add("is-focus");
        list.classList.toggle("has-focus", !!current);
      };

      list.addEventListener(
        "pointerover",
        (e) => {
          let el = e.target as HTMLElement | null;
          while (el && el !== list && !entries.has(el)) el = el.parentElement;
          // Over a gap the target is the list itself: keep the entry we had.
          if (el && el !== list) focus(el);
        },
        { signal },
      );
      list.addEventListener(
        "pointerleave",
        () => {
          // A fast flick switches pointer events off for a moment
          // (scrolling.ts), which reads as leaving; check again once it ends.
          if (document.documentElement.classList.contains("is-scrolling")) {
            window.setTimeout(() => !list.matches(":hover") && focus(null), 260);
          } else focus(null);
        },
        { signal },
      );
      signal.addEventListener("abort", () => {
        focus(null);
        list.classList.remove("dims");
      });
    }
  }
});
