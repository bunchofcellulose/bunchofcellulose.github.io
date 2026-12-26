/**
 * The live running head.
 *
 * A printed paper repeats its title and the current section at the top of every
 * page. Once the reader has scrolled past the document's own head, a thin folio
 * slides in carrying the title, the section they are in, and a page count —
 * a "page" being one viewport — over a structural rule that fills as they read.
 *
 * The section is a button: it opens the page's contents, built from its
 * numbered headings when first asked for, with the current one marked.
 */
import { onPage } from "./lifecycle";

/** Numbered headings, in document order: the same set the CSS counters count. */
const HEADINGS =
  ".section__heading:not(.section__heading--plain), .prose h2";

onPage((signal) => {
  const folio = document.querySelector<HTMLElement>("[data-folio]");
  if (!folio) return;

  // The running title goes back to the top of the page.
  folio.querySelector("[data-folio-top]")?.addEventListener(
    "click",
    () => {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    },
    { signal },
  );

  const sectionEl = folio.querySelector<HTMLElement>("[data-folio-section]")!;
  const pageEl = folio.querySelector<HTMLElement>("[data-folio-page]")!;
  const progressEl = folio.querySelector<HTMLElement>("[data-folio-progress]")!;
  const contentsEl = folio.querySelector<HTMLElement>("[data-folio-contents]")!;

  const headings = [...document.querySelectorAll<HTMLElement>(HEADINGS)];
  const head = document.querySelector<HTMLElement>(
    ".titleblock, .pagehead, .essay__head",
  );

  const essay = document.querySelector<HTMLElement>("article[data-reading-minutes]");
  const minutes = Number(essay?.dataset.readingMinutes ?? 0);

  let frame = 0;
  let lastSection = "";
  let currentIndex = -1;

  const setOpen = (open: boolean) => {
    if (open) {
      // Built on demand, after permalinks.ts has given every section an id.
      const list = document.createElement("ol");
      headings.forEach((h, i) => {
        const id = h.closest("section")?.id || h.id;
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `#${id}`;
        a.className = "plain";
        a.innerHTML = `<span class="folio__num">${i + 1}</span>`;
        a.append(document.createTextNode(h.textContent?.trim() ?? ""));
        if (i === currentIndex) a.setAttribute("aria-current", "true");
        li.append(a);
        list.append(li);
      });
      contentsEl.replaceChildren(list);
    }
    contentsEl.hidden = !open;
    sectionEl.setAttribute("aria-expanded", String(open));
    folio.classList.toggle("is-open", open);
  };

  sectionEl.addEventListener("click", () => setOpen(contentsEl.hidden), { signal });
  contentsEl.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) setOpen(false);
  }, { signal });
  document.addEventListener("keydown", (e) => e.key === "Escape" && setOpen(false), { signal });
  document.addEventListener("pointerdown", (e) => {
    if (!folio.contains(e.target as Node)) setOpen(false);
  }, { signal });

  const update = () => {
    frame = 0;
    const doc = document.documentElement;
    const vh = window.innerHeight;
    const max = Math.max(1, doc.scrollHeight - vh);
    const y = window.scrollY;

    const threshold = head ? head.offsetTop + head.offsetHeight * 0.6 : 240;
    const shown = y > threshold;
    folio.classList.toggle("is-shown", shown);
    if (!shown && !contentsEl.hidden) setOpen(false);

    progressEl.style.transform = `scaleX(${Math.min(1, y / max).toFixed(4)})`;

    // On an essay, how much reading is left, from its expected reading time.
    let left = "";
    if (essay && minutes > 0) {
      const top = essay.getBoundingClientRect().top + y;
      const span = Math.max(1, essay.offsetHeight - vh * 0.6);
      const done = Math.min(1, Math.max(0, (y - top + vh * 0.4) / span));
      const remaining = Math.ceil(minutes * (1 - done));
      left = remaining > 0 ? `${remaining} min left` : "finished";
    }
    // "p. 2 of 6" counted viewports, not pages: decoration posing as data.
    pageEl.textContent = left;

    // The current section is the last numbered heading above a reading line a
    // third of the way down the viewport.
    let current = -1;
    for (let i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top < vh * 0.33) current = i;
      else break;
    }
    currentIndex = current;
    const label =
      current >= 0
        ? `§${current + 1} ${headings[current].textContent?.trim() ?? ""}`
        : "Contents";
    if (label !== lastSection) {
      lastSection = label;
      // "You are here" in the page's own Contents block, too.
      document.querySelectorAll(".contents a[href^='#']").forEach((a) => {
        const here = current >= 0 && a.getAttribute("href") === `#${headings[current].closest("section, .section")?.id}`;
        a.closest("li")?.classList.toggle("is-here", here);
      });
      sectionEl.textContent = label;
      // Retrigger the small settle animation on each change of section.
      sectionEl.classList.remove("is-new");
      void sectionEl.offsetWidth;
      sectionEl.classList.add("is-new");
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true, signal });
  window.addEventListener("resize", schedule, { passive: true, signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
  update();
});
