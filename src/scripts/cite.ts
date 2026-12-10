/**
 * Quote and cite. Select a passage and a small tool appears above it:
 *
 * - Quote copies the passage with its attribution and a link to its section:
 *     “…” — Akshat Srivastava, I study physics and mathematics, §2.
 *     https://…/#research
 * - Cite copies a BibTeX entry for the page, with the section in `note`.
 *
 * A paper is something you quote from; this makes that one gesture.
 */
import { onPage } from "./lifecycle";

const HEADINGS = ".section__heading:not(.section__heading--plain), .prose h2";

function context(node: Node) {
  const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  const headings = [...document.querySelectorAll<HTMLElement>(HEADINGS)];
  // The section a node is in is the last numbered heading that precedes it.
  let index = -1;
  headings.forEach((h, i) => {
    if (el && h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) index = i;
  });
  const heading = index >= 0 ? headings[index] : null;
  const anchor = heading?.closest("section")?.id || heading?.id || "";
  const url = new URL(location.href);
  url.hash = anchor;
  return { number: index + 1, url: anchor ? url.href : location.href.split("#")[0] };
}

function meta() {
  const author =
    document.querySelector('meta[property="og:site_name"]')?.getAttribute("content") ?? "";
  const title = (
    document.querySelector<HTMLElement>(".titleblock__title, .pagehead__title, .essay__title")
      ?.getAttribute("aria-label") ??
    document.querySelector("main h1")?.textContent ??
    document.title
  )
    .trim()
    .replace(/\.$/, "");
  return { author, title };
}

onPage((signal) => {
  const main = document.querySelector("main");
  if (!main) return;

  const tool = document.createElement("div");
  tool.className = "citetool";
  tool.setAttribute("role", "toolbar");
  tool.setAttribute("aria-label", "Quote or cite the selection");
  tool.innerHTML =
    '<button type="button" data-act="quote">Quote</button>' +
    '<button type="button" data-act="cite">Cite</button>';
  document.body.append(tool);
  signal.addEventListener("abort", () => tool.remove());

  let text = "";
  let range: Range | null = null;

  const hide = () => {
    tool.classList.remove("is-open");
    tool.querySelectorAll("button").forEach((b) => (b.textContent = b.dataset.act === "quote" ? "Quote" : "Cite"));
  };

  const show = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return hide();
    const r = selection.getRangeAt(0);
    if (!main.contains(r.commonAncestorContainer)) return hide();
    const value = selection.toString().replace(/\s+/g, " ").trim();
    if (value.length < 4) return hide();
    text = value;
    range = r.cloneRange();

    const rect = r.getBoundingClientRect();
    tool.classList.add("is-open");
    const width = tool.offsetWidth;
    const left = Math.max(
      8,
      Math.min(rect.left + rect.width / 2 - width / 2, document.documentElement.clientWidth - width - 8),
    );
    tool.style.left = `${left + window.scrollX}px`;
    tool.style.top = `${rect.top + window.scrollY - tool.offsetHeight - 8}px`;
  };

  document.addEventListener(
    "pointerup",
    (event) => {
      if (tool.contains(event.target as Node)) return;
      // Let the selection settle first.
      window.setTimeout(show, 10);
    },
    { signal },
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (event.shiftKey || event.key.startsWith("Arrow")) show();
      if (event.key === "Escape") hide();
    },
    { signal },
  );
  document.addEventListener(
    "selectionchange",
    () => {
      if (window.getSelection()?.isCollapsed) hide();
    },
    { signal },
  );

  tool.addEventListener(
    "click",
    async (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>("button");
      if (!button || !range) return;
      const { author, title } = meta();
      const { number, url } = context(range.startContainer);
      const section = number > 0 ? `, §${number}` : "";
      const year = new Date().getFullYear();

      const payload =
        button.dataset.act === "quote"
          ? `“${text}” — ${author}, ${title}${section}.\n${url}`
          : [
              `@misc{${author.split(" ").pop()?.toLowerCase() ?? "site"}${year},`,
              `  author       = {${author}},`,
              `  title        = {${title}},`,
              `  year         = {${year}},`,
              `  howpublished = {\\url{${url}}},`,
              number > 0 ? `  note         = {Section ${number}}` : `  note         = {Accessed ${new Date().toISOString().slice(0, 10)}}`,
              `}`,
            ].join("\n");

      try {
        await navigator.clipboard.writeText(payload);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Could not copy";
      }
      window.setTimeout(hide, 900);
    },
    { signal },
  );

  window.addEventListener("scroll", () => tool.classList.contains("is-open") && show(), {
    passive: true,
    signal,
  });
});
