/**
 * The first page of each research paper, drawn beside its entry
 * (ResearchList.astro), with its page count: "PDF · 6 pp.".
 *
 * Drawn only when an entry comes near the viewport, through the same lazily
 * imported pdf.js as the hover previews (pdf-thumb.ts), so a page that never
 * scrolls to its research costs nothing. Until then the slot is a blank page.
 */
import { onPage } from "./lifecycle";
import { pdfThumbs } from "./pdf-thumb";

onPage((signal) => {
  const slots = [...document.querySelectorAll<HTMLAnchorElement>("a[data-pdf-thumb]")];
  if (!slots.length) return;

  const draw = async (slot: HTMLAnchorElement) => {
    if (slot.dataset.drawn) return;
    slot.dataset.drawn = "true";
    try {
      const pdf = await pdfThumbs(slot.getAttribute("href")!, 0);
      if (signal.aborted) return;
      const img = document.createElement("img");
      img.src = pdf.first;
      img.alt = "";
      slot.querySelector(".worklist__page")?.replaceChildren(img);
      const pages = slot.querySelector("[data-pdf-pages]");
      if (pages) pages.textContent = `PDF · ${pdf.count} pp.`;
    } catch {
      delete slot.dataset.drawn;
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          io.unobserve(entry.target);
          draw(entry.target as HTMLAnchorElement);
        }
      }
    },
    { rootMargin: "400px 0px" },
  );
  slots.forEach((s) => io.observe(s));
  signal.addEventListener("abort", () => io.disconnect());
});
