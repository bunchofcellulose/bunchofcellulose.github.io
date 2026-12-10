/**
 * Small answers to doing things, rather than hovering.
 *
 * Find by double-click. Double-click any word in the paper and every other
 * place it occurs lights up (CSS Custom Highlight API, as glossary.ts marks
 * keywords), with the count set beside the word. `n` steps through them,
 * a click anywhere else clears it.
 *
 * Notes answer back. Hovering a footnote at the foot marks the marker in the
 * text that cites it, the way brush.ts links a panel to its caption.
 *
 * Copying an address. Alt-click an e-mail address copies it instead of opening
 * the mail client, and says so in place.
 */
import { onPage } from "./lifecycle";

const SKIP = "script, style, .folio, .preview, .keycard, .findnote, .citetool";

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement?.closest(SKIP) || !n.textContent?.trim()
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const out: Text[] = [];
  while (walker.nextNode()) out.push(walker.currentNode as Text);
  return out;
}

onPage((signal) => {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return;

  // ---- Find by double-click -------------------------------------------
  const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  const HighlightCtor = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (registry && HighlightCtor) {
    const note = document.createElement("p");
    note.className = "findnote";
    note.hidden = true;
    document.body.append(note);
    let ranges: Range[] = [];
    let step = -1;

    const clear = () => {
      registry.delete("find");
      registry.delete("find-current");
      note.hidden = true;
      ranges = [];
      step = -1;
    };
    signal.addEventListener("abort", () => (clear(), note.remove()));

    main.addEventListener(
      "dblclick",
      (e) => {
        if ((e.target as Element).closest("a, button, .keyword")) return;
        const word = window.getSelection()?.toString().trim() ?? "";
        if (!/^[\p{L}\p{N}'’-]{3,}$/u.test(word)) return clear();
        const re = new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");
        ranges = [];
        for (const node of textNodes(main)) {
          for (const m of (node.textContent ?? "").matchAll(re)) {
            const r = new Range();
            r.setStart(node, m.index!);
            r.setEnd(node, m.index! + m[0].length);
            ranges.push(r);
          }
        }
        registry.set("find", new HighlightCtor(...ranges));
        step = -1;
        const rect = window.getSelection()!.getRangeAt(0).getBoundingClientRect();
        note.textContent =
          ranges.length > 1
            ? `“${word}” · ${ranges.length} on this page · n for next`
            : `“${word}” · only here`;
        note.hidden = false;
        note.style.left = `${rect.left + window.scrollX}px`;
        note.style.top = `${rect.bottom + window.scrollY + 6}px`;
      },
      { signal },
    );

    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") return clear();
        if (e.key !== "n" || !ranges.length || e.metaKey || e.ctrlKey || e.altKey) return;
        if ((e.target as Element).closest?.("input, textarea, [contenteditable]")) return;
        step = (step + 1) % ranges.length;
        const r = ranges[step];
        registry.set("find-current", new HighlightCtor(r));
        const rect = r.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight / 3, behavior: "smooth" });
        note.textContent = note.textContent!.replace(/ · (n for next|\d+ of \d+)$/, ` · ${step + 1} of ${ranges.length}`);
        const at = r.getBoundingClientRect();
        note.style.left = `${at.left + window.scrollX}px`;
        note.style.top = `${at.bottom + window.scrollY + 6 + (rect.top - at.top)}px`;
      },
      { signal },
    );
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (e.detail < 2 && !(e.target as Element).closest?.(".findnote")) clear();
      },
      { signal },
    );
  }

  // ---- Notes answer back ------------------------------------------------
  for (const item of document.querySelectorAll<HTMLElement>(".notes li[id^='fn-'], .footnotes li[id]")) {
    const markers = document.querySelectorAll(`a[href="#${item.id}"]`);
    if (!markers.length) continue;
    item.addEventListener("pointerenter", () => markers.forEach((m) => m.classList.add("is-cited")), { signal });
    item.addEventListener("pointerleave", () => markers.forEach((m) => m.classList.remove("is-cited")), { signal });
  }

  // ---- Print, and copy-to-clipboard buttons --------------------------------
  document.querySelectorAll<HTMLElement>("[data-print]").forEach((b) =>
    b.addEventListener("click", () => window.print(), { signal }),
  );
  document.querySelectorAll<HTMLButtonElement>("button[data-copy]").forEach((b) => {
    const label = b.textContent;
    b.addEventListener(
      "click",
      async () => {
        const text = document.getElementById(b.dataset.copy!)?.textContent ?? "";
        try {
          await navigator.clipboard.writeText(text);
          b.textContent = "Copied";
        } catch {
          b.textContent = "Could not copy";
        }
        window.setTimeout(() => (b.textContent = label), 1600);
      },
      { signal },
    );
  });

  // ---- Alt-click copies an address ---------------------------------------
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href^='mailto:']")) {
    link.addEventListener(
      "click",
      async (e) => {
        if (!e.altKey) return;
        e.preventDefault();
        const address = link.getAttribute("href")!.slice("mailto:".length);
        try {
          await navigator.clipboard.writeText(address);
          link.dataset.copied = "copied";
        } catch {
          link.dataset.copied = "could not copy";
        }
        window.setTimeout(() => delete link.dataset.copied, 1600);
      },
      { signal },
    );
  }
});
