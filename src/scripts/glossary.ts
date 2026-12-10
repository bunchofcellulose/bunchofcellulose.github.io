/**
 * Two ways the page answers back about its own words.
 *
 * Glossary. A page may carry a JSON glossary in
 * `<script type="application/json" id="glossary">[{abbr, full}]</script>`.
 * Every mention of an abbreviation in `main` (outside the title block and the
 * keywords) is wrapped in a `.gloss` span, set with a dotted underline; hover
 * or focus shows its expansion through the ordinary preview (previews.ts).
 *
 * Keywords. Each keyword under the abstract becomes live: hovering it marks
 * every place it occurs in the document, using the CSS Custom Highlight API —
 * ranges painted by `::highlight(keyword)`, with no change to the DOM at all —
 * and prints the count beside it. Clicking it steps through the occurrences.
 */
import { onPage } from "./lifecycle";

const SKIP = ".titleblock, .keywords, .notes, script, style, code, pre, .gloss, .folio, .preview, h1, h2, h3, h4";

function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(SKIP) || !node.textContent?.trim()
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function glossary(main: HTMLElement) {
  if (main.dataset.glossed) return;
  const source = document.getElementById("glossary");
  if (!source) return;
  const entries: { abbr: string; full: string }[] = JSON.parse(source.textContent || "[]");
  if (!entries.length) return;
  main.dataset.glossed = "true";

  const full = new Map(entries.map((e) => [e.abbr, e.full]));
  // Longest first, so "ISI LIMIT" is never split into a stray "ISI".
  const pattern = new RegExp(
    `\\b(${[...full.keys()].sort((a, b) => b.length - a.length).map(escape).join("|")})\\b`,
    "g",
  );

  // Only the first mention of each is marked: a dotted rule under every
  // "NTU" on the page was noise, and one explanation is enough.
  const seen = new Set<string>();
  for (const node of textNodes(main)) {
    const text = node.textContent ?? "";
    pattern.lastIndex = 0;
    if (!pattern.test(text)) continue;
    pattern.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0;
    let marked = false;
    for (const match of text.matchAll(pattern)) {
      if (seen.has(match[0])) continue;
      seen.add(match[0]);
      marked = true;
      frag.append(text.slice(last, match.index));
      const span = document.createElement("span");
      span.className = "gloss";
      span.tabIndex = 0;
      span.dataset.gloss = full.get(match[0]);
      span.textContent = match[0];
      frag.append(span);
      last = match.index! + match[0].length;
    }
    if (!marked) continue;
    frag.append(text.slice(last));
    node.replaceWith(frag);
  }
}

function keywords(main: HTMLElement, signal: AbortSignal) {
  const line = document.querySelector<HTMLElement>(".keywords");
  const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  const HighlightCtor = (window as unknown as { Highlight?: new (...r: Range[]) => unknown })
    .Highlight;
  if (!line || !registry || !HighlightCtor) return;

  const words = [...line.querySelectorAll<HTMLElement>("[data-keyword]")];
  if (!words.length) return;
  const nodes = textNodes(main);

  const rangesFor = (keyword: string) => {
    // A light stem, so "Olympiads" also finds "olympiad".
    const stem = keyword.replace(/s$/i, "");
    const re = new RegExp(`\\b${escape(stem)}`, "gi");
    const ranges: Range[] = [];
    for (const node of nodes) {
      if (!node.isConnected) continue;
      for (const m of (node.textContent ?? "").matchAll(re)) {
        const r = new Range();
        r.setStart(node, m.index!);
        // Extend over the rest of the word, so "Olympiad" marks "Olympiads".
        const rest = (node.textContent ?? "").slice(m.index! + m[0].length).match(/^\w*/)?.[0] ?? "";
        r.setEnd(node, m.index! + m[0].length + rest.length);
        ranges.push(r);
      }
    }
    return ranges;
  };

  for (const word of words) {
    const ranges = rangesFor(word.dataset.keyword ?? "");
    word.dataset.count = String(ranges.length);
    word.tabIndex = 0;
    word.setAttribute("role", "button");
    word.title = ranges.length
      ? `${ranges.length} mention${ranges.length === 1 ? "" : "s"} on this page; click to step through`
      : "Not mentioned elsewhere on this page";
    let step = -1;

    const on = () => {
      registry.set("keyword", new HighlightCtor(...ranges));
      word.classList.add("is-lit");
    };
    const off = () => {
      registry.delete("keyword");
      registry.delete("keyword-current");
      word.classList.remove("is-lit");
    };
    const next = () => {
      if (!ranges.length) return;
      step = (step + 1) % ranges.length;
      const r = ranges[step];
      registry.set("keyword-current", new HighlightCtor(r));
      const rect = r.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight / 3, behavior: "smooth" });
    };

    word.addEventListener("pointerenter", on, { signal });
    word.addEventListener("focus", on, { signal });
    word.addEventListener("pointerleave", () => step < 0 && off(), { signal });
    word.addEventListener("blur", off, { signal });
    word.addEventListener("click", () => (on(), next()), { signal });
    word.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          on();
          next();
        }
      },
      { signal },
    );
  }

  // Stepping ends when the reader clicks anywhere else.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!(e.target as Element).closest?.("[data-keyword]")) {
        registry.delete("keyword");
        registry.delete("keyword-current");
        words.forEach((w) => w.classList.remove("is-lit"));
      }
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    registry.delete("keyword");
    registry.delete("keyword-current");
  });
}

onPage((signal) => {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return;
  glossary(main);
  keywords(main, signal);
});
