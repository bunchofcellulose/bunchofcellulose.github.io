/**
 * Two small touches that need script.
 *
 * 1. The document title is inked in word by word on the first page of a visit,
 *    the way a page comes up through a slow printer. Once per session: a reader
 *    navigating back home should not have to wait for it again.
 *
 * 2. A referee's report in the console, for whoever opens the devtools.
 */
import { onPage, prefersReducedMotion } from "./lifecycle";

const SEEN = "inked";

onPage(() => {
  const title = document.querySelector<HTMLElement>(
    ".titleblock__title, .pagehead__title, .essay__title",
  );
  if (!title || title.dataset.inked || prefersReducedMotion()) return;
  try {
    if (sessionStorage.getItem(SEEN)) return;
    sessionStorage.setItem(SEEN, "1");
  } catch {
    return;
  }

  title.dataset.inked = "true";
  title.setAttribute("aria-label", title.textContent?.trim() ?? "");
  const words = (title.textContent ?? "").trim().split(/\s+/);
  title.replaceChildren(
    ...words.flatMap((word, i) => {
      const span = document.createElement("span");
      span.className = "ink-word";
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--i", String(i));
      span.textContent = word;
      return i < words.length - 1 ? [span, document.createTextNode(" ")] : [span];
    }),
  );
});

console.log(
  "%cReferee report%c\n\n" +
    "Summary. The author presents a personal website in the form of a preprint.\n\n" +
    "Major comments.\n" +
    "  1. The reader is invited to press \\ on any page to inspect the source.\n" +
    "  2. Any passage may be selected, quoted and cited.\n\n" +
    "Minor comments.\n" +
    "  1. The dad jokes have not been peer reviewed.\n\n" +
    "Recommendation: accept with minor revisions.",
  "font: 600 14px Georgia, serif",
  "font: 12px Georgia, serif",
);
