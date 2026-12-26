/**
 * Fallback only. Papers' first pages are rendered at build time
 * (src/lib/paper-thumb.ts); this draws one in the browser only for an entry
 * whose build-time render failed (`a[data-pdf-thumb]` is set only then).
 *
 * pdf.js renders on the main thread, so this is kept out of the reader's way:
 * a page is drawn only when its entry nears the viewport, at the size it is
 * shown (not the preview's 300px), one paper at a time and only while the
 * browser is idle. The result is cached in localStorage, keyed by the PDF and
 * the size, so each paper is drawn once per visitor rather than per visit.
 * (Drawn eagerly at preview size, three papers cost half a second of blocked
 * main thread mid-scroll on a slower machine.)
 */
import { onPage } from "./lifecycle";
import { pdfThumbs } from "./pdf-thumb";

const WIDTH = 96; // CSS px; the slot is 4.6rem.
const VERSION = 1;
const key = (href: string) => `paper-thumb:${VERSION}:${WIDTH}:${href}`;

interface Cached {
  src: string;
  count: number;
}

function cached(href: string): Cached | null {
  try {
    return JSON.parse(localStorage.getItem(key(href)) ?? "null");
  } catch {
    return null;
  }
}

const idle = (fn: () => void): void => {
  if ("requestIdleCallback" in window) window.requestIdleCallback(fn, { timeout: 2000 });
  else setTimeout(fn, 200);
};

onPage((signal) => {
  const slots = [...document.querySelectorAll<HTMLAnchorElement>("a[data-pdf-thumb]")];
  if (!slots.length) return;

  const show = (slot: HTMLAnchorElement, { src, count }: Cached) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.decoding = "async";
    slot.querySelector(".worklist__page, .item__page")?.replaceChildren(img);
    const pages = slot.querySelector("[data-pdf-pages]");
    if (pages) pages.textContent = `PDF · ${count} pp.`;
    slot.dataset.drawn = "true";
  };

  // Anything already drawn on an earlier visit costs nothing now.
  const todo = slots.filter((slot) => {
    const hit = cached(slot.getAttribute("href")!);
    if (hit) show(slot, hit);
    return !hit;
  });
  if (!todo.length) return;

  // One at a time, in idle time: never two pdf.js renders back to back
  // inside a scroll.
  const queue: HTMLAnchorElement[] = [];
  let busy = false;
  const next = () => {
    if (busy || signal.aborted) return;
    const slot = queue.shift();
    if (!slot) return;
    busy = true;
    idle(async () => {
      const href = slot.getAttribute("href")!;
      try {
        const pdf = await pdfThumbs(href, 0, WIDTH);
        if (signal.aborted) return;
        const value = { src: pdf.first, count: pdf.count };
        show(slot, value);
        try {
          localStorage.setItem(key(href), JSON.stringify(value));
        } catch {}
      } catch {}
      busy = false;
      next();
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        queue.push(entry.target as HTMLAnchorElement);
      }
      next();
    },
    { rootMargin: "200px 0px" },
  );
  todo.forEach((s) => io.observe(s));
  signal.addEventListener("abort", () => io.disconnect());
});
