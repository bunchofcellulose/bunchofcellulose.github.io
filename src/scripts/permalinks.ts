/**
 * Section permalinks. Hovering a numbered heading turns its hanging number into
 * a §; clicking the heading copies a link to that section and says so beside
 * it, briefly. Sections without an `id` are given one from their heading.
 */
import { onPage } from "./lifecycle";

const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

onPage((signal) => {
  const headings = document.querySelectorAll<HTMLElement>(
    ".section__heading:not(.section__heading--plain), .subsection__heading, .prose h2, .prose h3",
  );

  for (const heading of headings) {
    const owner = heading.closest<HTMLElement>("section") ?? heading;
    const anchor = heading.matches(".prose *") ? heading : owner;
    if (!anchor.id) {
      const base = slug(heading.textContent ?? "") || "section";
      let id = base;
      for (let n = 2; document.getElementById(id); n++) id = `${base}-${n}`;
      anchor.id = id;
    }

    heading.classList.add("is-linkable");
    heading.title = "Copy a link to this section";

    let timer = 0;
    heading.addEventListener(
      "click",
      async () => {
        // Don't hijack a click that was the end of a text selection.
        if (window.getSelection()?.toString()) return;
        const url = new URL(location.href);
        url.hash = anchor.id;
        history.replaceState(history.state, "", url);
        try {
          await navigator.clipboard.writeText(url.href);
          heading.dataset.copied = "link copied";
        } catch {
          heading.dataset.copied = "linked";
        }
        window.clearTimeout(timer);
        timer = window.setTimeout(() => delete heading.dataset.copied, 1600);
      },
      { signal },
    );
  }
});
