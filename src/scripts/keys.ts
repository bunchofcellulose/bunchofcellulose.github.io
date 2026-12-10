/**
 * Reading by keyboard, as a pager or a PDF viewer reads.
 *
 *   j / k   next / previous section
 *   g / G   top / end of the paper
 *   t       the Contents
 *   ?       this card
 *
 * The card is set like a short table: key in the mono face, action in the
 * serif. Keys are ignored while typing, and with any modifier held, so they
 * never take a browser shortcut.
 */
import { onPage } from "./lifecycle";

const KEYS: [string, string][] = [
  ["j", "next section"],
  ["k", "previous section"],
  ["g", "top of the paper"],
  ["G", "end of the paper"],
  ["t", "contents"],
  ["\\", "source view"],
  ["p", "print or save as PDF"],
  ["?", "this card"],
  ["Esc", "close"],
];

onPage((signal) => {
  const headings = [...document.querySelectorAll<HTMLElement>("main .section__heading")];
  const smooth = window.matchMedia("(prefers-reduced-motion: no-preference)").matches ? "smooth" : "auto";

  const card = document.createElement("aside");
  card.className = "keycard";
  card.hidden = true;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Keyboard shortcuts");
  const title = document.createElement("p");
  title.className = "keycard__title";
  title.textContent = "Keys";
  const list = document.createElement("dl");
  for (const [key, action] of KEYS) {
    const dt = document.createElement("dt");
    dt.textContent = key;
    const dd = document.createElement("dd");
    dd.textContent = action;
    list.append(dt, dd);
  }
  card.append(title, list);
  document.body.append(card);
  signal.addEventListener("abort", () => card.remove());

  const go = (el: Element | null) => {
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.12;
    window.scrollTo({ top, behavior: smooth });
  };

  const step = (dir: 1 | -1) => {
    const line = window.innerHeight * 0.2;
    const tops = headings.map((h) => h.getBoundingClientRect().top);
    const target =
      dir === 1
        ? headings[tops.findIndex((t) => t > line + 4)]
        : headings[tops.map((t) => t < line - 4).lastIndexOf(true)];
    go(target ?? null);
  };

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      switch (e.key) {
        case "j": step(1); break;
        case "k": step(-1); break;
        case "g": window.scrollTo({ top: 0, behavior: smooth }); break;
        case "G": window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth }); break;
        case "t": go(document.querySelector(".contents-block")); break;
        case "?": card.hidden = !card.hidden; break;
        case "p": window.print(); break;
        case "Escape": card.hidden = true; return;
        default: return;
      }
      e.preventDefault();
    },
    { signal },
  );
  document.addEventListener("pointerdown", (e) => {
    if (!card.contains(e.target as Node)) card.hidden = true;
  }, { signal });
});
