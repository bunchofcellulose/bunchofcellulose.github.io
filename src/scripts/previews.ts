/**
 * Hover previews, after gwern.net's popups and Distill's details-on-demand.
 *
 * Three kinds of link open a small floating note on hover or keyboard focus,
 * so the reader never has to leave their place to find out where a link goes:
 *
 * - a footnote marker (`.fnref`) shows the footnote itself;
 * - a same-page anchor to a section (the Contents) shows its heading and the
 *   opening of its text;
 * - a link to another page of this site shows that page's label, title and
 *   description, read from its own HTML and cached;
 * - a link to a PDF on this site shows its first page, drawn by pdf.js, then
 *   leafs through the next two while the pointer stays (pdf-thumb.ts);
 * - a link to one of the repositories in sims.ts runs a live version of it,
 *   which the pointer can play with once inside the note.
 *
 * Only on devices that can hover. On touch, links simply work as links.
 */
import { onPage, hasFinePointer, prefersReducedMotion } from "./lifecycle";
import { pdfThumbs } from "./pdf-thumb";
import type { Sim } from "./sims";

interface Preview {
  label?: string;
  title?: string;
  body: string;
  /** Body is trusted same-origin markup (a footnote), not plain text. */
  html?: boolean;
  foot?: string;
  /** The page's own image (an essay's or a project's), when it has one. */
  image?: string;
  /** A document's later pages, shown in turn after `image` (PDFs). */
  pages?: Promise<string[]>;
  /** Total page count, for the "p. 2 of 12" counter. */
  count?: number;
  /** A line of apparatus under the body: an essay's date and reading time. */
  meta?: string;
  /** Another page's numbered sections, listed as a contents. */
  contents?: string[];
  /** A live simulation, drawn under the title (sims.ts). */
  sim?: Sim;
}

const cache = new Map<string, Promise<Preview | null>>();

function clip(text: string, max = 240): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")) + " …";
}

function sectionPreview(id: string): Preview | null {
  const target = document.getElementById(id);
  if (!target) return null;
  const heading = target.querySelector(".section__heading, h2, h3");
  const body = target.querySelector<HTMLElement>(
    ".section__body p, .section__body li, .section__body figcaption",
  );
  // The hanging number is a CSS counter, so recover it from document order.
  const numbered = [
    ...document.querySelectorAll(
      ".section__heading:not(.section__heading--plain)",
    ),
  ];
  const index = heading ? numbered.indexOf(heading) : -1;
  // Backlinks, as gwern.net lists them: how often the rest of the page points
  // here, not counting the Contents.
  const refs = [...document.querySelectorAll(`main a[href="#${CSS.escape(id)}"]`)].filter(
    (a) => !a.closest(".contents, .folio"),
  ).length;
  return {
    foot: refs ? `Referenced ${refs === 1 ? "once" : `${refs} times`} on this page` : undefined,
    label: index >= 0 ? `Section ${index + 1}` : "Section",
    title: heading?.textContent?.trim(),
    // innerText keeps the line breaks between an entry's fields (title, year,
    // note); textContent would run them together.
    body: clip((body?.innerText ?? "").split(/\n+/).map((s) => s.trim()).filter(Boolean).join(" · ")),
  };
}

function footnotePreview(id: string): Preview | null {
  const note = document.getElementById(id);
  if (!note) return null;
  const copy = note.cloneNode(true) as HTMLElement;
  copy.querySelector(".notes__back")?.remove();
  const number = id.replace(/^fn-/, "");
  return { label: `Note ${number}`, body: copy.innerHTML, html: true };
}

function markdownNote(id: string, link: HTMLElement): Preview | null {
  const note = document.getElementById(id);
  if (!note) return null;
  const copy = note.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[data-footnote-backref]").forEach((a) => a.remove());
  return { label: `Note ${link.textContent?.trim() ?? ""}`, body: copy.innerHTML, html: true };
}

/** Images already asked for, so a preview can wait until its picture is ready. */
const images = new Map<string, Promise<void>>();

function preload(src: string): Promise<void> {
  if (!images.has(src)) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    images.set(src, img.decode().catch(() => {}));
  }
  return images.get(src)!;
}

/** Another page of the site, fetched once and parsed; reused for every link to it. */
const pages = new Map<string, Promise<Document | null>>();

function fetchPage(path: string): Promise<Document | null> {
  if (!pages.has(path)) {
    pages.set(
      path,
      fetch(path, { headers: { Accept: "text/html" } })
        .then((response) => (response.ok ? response.text() : Promise.reject()))
        .then((html) => new DOMParser().parseFromString(html, "text/html"))
        .catch(() => null),
    );
  }
  return pages.get(path)!;
}

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/**
 * A page of the site, as its own head gives it: eyebrow, title, description,
 * and then what is in it — its numbered sections, the way a contents page
 * lists them, or for an essay its date line and reading time. A link to a
 * section of another page ("/plates#nature") previews that section instead.
 */
async function pagePreview(url: URL): Promise<Preview | null> {
  const doc = await fetchPage(url.pathname);
  if (!doc) return null;
  const main = doc.querySelector("main");
  const foot = url.pathname + url.hash;

  // A section of that page: its heading, the first thing under it.
  const id = decodeURIComponent(url.hash.slice(1));
  const target = id ? doc.getElementById(id) : null;
  if (target) {
    const heading = target.querySelector(".section__heading, h2, h3");
    const body = target.querySelector(
      ".section__body > p, .item__note, .entry__note, .worklist__note, .posts__note, .plates__meta, p",
    );
    return {
      label: text(main?.querySelector("h1")) || undefined,
      title: text(heading) || text(target),
      body: clip(text(body)),
      foot,
    };
  }

  const description = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  // Every page has an og:image, but most fall back to the site's share card;
  // only a page's own picture says anything about it.
  // Prefer the page's small preview copy; fall back to its share image.
  const small = doc.querySelector('meta[name="preview:image"]')?.getAttribute("content");
  const og = doc.querySelector('meta[property="og:image"]')?.getAttribute("content");
  const image = small ?? (og && !/\/og\.jpg$/.test(og) ? og : undefined);
  if (image) preload(image);

  const essay = main?.querySelector("article[data-reading-minutes]");
  const meta = essay ? text(main?.querySelector(".essay__date")) : "";
  const contents = essay
    ? []
    : [...(main?.querySelectorAll(".section > .section__heading:not(.section__heading--plain)") ?? [])]
        .map((h) => text(h.querySelector(".section__title") ?? h).replace(/^\d+\s*/, ""))
        .filter(Boolean)
        .slice(0, 8);

  return {
    image,
    label: text(main?.querySelector(".smallcaps, .pagehead__label")) || undefined,
    title: text(main?.querySelector("h1")) || doc.title,
    body: clip(description),
    meta: meta || undefined,
    contents: contents.length > 1 ? contents : undefined,
    foot,
  };
}

function pdfPreview(link: HTMLAnchorElement, url: URL): Promise<Preview | null> {
  const key = url.pathname;
  if (!cache.has(key)) {
    // The entry the link belongs to names the document better than its file.
    const entry = link
      .closest("li")
      ?.querySelector(".worklist__title, .item__title, .entry__title")
      ?.textContent?.trim() ??
      // …or a title block's contact line names it ("Curriculum vitae:").
      link.closest(".titleblock__meta")?.querySelector(".titleblock__meta--italic")
        ?.textContent?.replace(/:\s*$/, "").trim();
    const file = decodeURIComponent(key.split("/").pop() ?? key);
    cache.set(
      key,
      pdfThumbs(key)
        .then((pdf) => ({
          label: `PDF · ${pdf.count} page${pdf.count === 1 ? "" : "s"}`,
          title: entry ?? pdf.title ?? file,
          body: "",
          image: pdf.first,
          pages: pdf.rest,
          count: pdf.count,
          foot: file,
        }))
        // If pdf.js cannot load or read the file, still say what the link is.
        .catch(() => ({ label: "PDF", title: entry ?? file, body: "Opens in a new tab.", foot: file })),
    );
  }
  return cache.get(key)!;
}

/** A link off the site: say where it goes before the reader leaves. */
function externalPreview(link: HTMLAnchorElement, url: URL): Preview {
  const note =
    link.dataset.note ??
    link
      .closest("li, .linklist__row")
      ?.querySelector(".linklist__note, .item__note, .entry__note")
      ?.textContent?.trim();
  return {
    label: "External link",
    title: url.hostname.replace(/^www\./, ""),
    body: note && note !== link.textContent?.trim() ? clip(note, 160) : "",
    foot: `${url.hostname}${url.pathname === "/" ? "" : url.pathname} ↗`,
  };
}

function resolve(link: HTMLElement): Promise<Preview | null> | null {
  // A glossary term (glossary.ts): its expansion.
  if (link.matches(".gloss")) {
    return Promise.resolve({ label: "Abbreviation", title: link.textContent ?? "", body: link.dataset.gloss ?? "" });
  }
  // Elements that explain themselves (the collage panels) opt out.
  if (link.hasAttribute("data-no-preview") || !(link instanceof HTMLAnchorElement)) return null;
  const href = link.getAttribute("href") ?? "";
  if (href.startsWith("#fn-")) return Promise.resolve(footnotePreview(href.slice(1)));
  // An essay's Markdown footnotes (remark-gfm: `#user-content-fn-…`).
  if (link.hasAttribute("data-footnote-ref")) return Promise.resolve(markdownNote(href.slice(1), link));
  if (href.startsWith("#") && href.length > 1) {
    const target = document.getElementById(href.slice(1));
    if (target?.matches("section, .section")) {
      return Promise.resolve(sectionPreview(href.slice(1)));
    }
    return null;
  }

  const url = new URL(link.href, location.href);
  if (url.protocol === "mailto:") {
    return Promise.resolve({ label: "E-mail", title: url.pathname, body: "Click to write. Alt-click copies the address." });
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  if (url.origin !== location.origin) {
    if (url.hostname === "github.com" && /^\/bunchofcellulose\/[^/]+\/?$/i.test(url.pathname)) {
      return import("./sims").then(({ simFor }) => {
        const sim = simFor(url);
        if (!sim) return externalPreview(link, url);
        return { label: sim.label, title: sim.title, body: "", sim, foot: `${url.hostname}${url.pathname} ↗` };
      });
    }
    return Promise.resolve(externalPreview(link, url));
  }
  if (url.pathname === location.pathname) return null;
  if (/\.pdf$/i.test(url.pathname)) return pdfPreview(link, url);
  // Other files (the feed) are not pages.
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return null;
  return pagePreview(url);
}

/**
 * Start fetching a same-site page (and so its picture) the moment the pointer
 * reaches its link, so the preview is ready when the pointer has rested.
 * Pages only: a few KB of HTML. PDFs still wait for the pointer to rest.
 */
function warm(link: HTMLElement) {
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("data-no-preview")) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname === location.pathname) return;
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return;
  void pagePreview(url);
}

function render(box: HTMLElement, p: Preview) {
  box.replaceChildren();
  if (p.image) {
    const img = document.createElement("img");
    img.className = p.pages ? "preview__image preview__image--page" : "preview__image";
    img.alt = "";
    img.src = p.image;
    box.append(img);
  }
  if (p.label) {
    const el = document.createElement("p");
    el.className = "preview__label";
    el.textContent = p.label;
    box.append(el);
  }
  if (p.title) {
    const el = document.createElement("p");
    el.className = "preview__title";
    el.textContent = p.title;
    box.append(el);
  }
  if (p.body) {
    const el = document.createElement("p");
    el.className = "preview__body";
    if (p.html) el.innerHTML = p.body;
    else el.textContent = p.body;
    box.append(el);
  }
  if (p.sim) {
    const figure = document.createElement("div");
    figure.className = "preview__sim";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", p.sim.title);
    const readout = document.createElement("p");
    readout.className = "preview__readout";
    const hint = document.createElement("p");
    hint.className = "preview__meta";
    hint.textContent = p.sim.hint;
    figure.append(canvas, readout, hint);
    box.append(figure);
  }
  if (p.meta) {
    const el = document.createElement("p");
    el.className = "preview__meta";
    el.textContent = p.meta;
    box.append(el);
  }
  if (p.contents) {
    const list = document.createElement("ol");
    list.className = "preview__contents";
    for (const title of p.contents) {
      const li = document.createElement("li");
      li.textContent = title;
      list.append(li);
    }
    box.append(list);
  }
  if (p.foot) {
    const el = document.createElement("p");
    el.className = "preview__foot";
    el.textContent = p.foot;
    box.append(el);
  }
}

function place(box: HTMLElement, link: HTMLElement) {
  const rect = link.getBoundingClientRect();
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const margin = 12;
  let left = rect.left + window.scrollX;
  left = Math.min(left, window.scrollX + document.documentElement.clientWidth - width - margin);
  left = Math.max(window.scrollX + margin, left);

  const below = rect.bottom + 8;
  const fitsBelow = below + height < window.innerHeight - margin;
  const top = fitsBelow ? below : rect.top - height - 8;
  box.style.left = `${left}px`;
  box.style.top = `${top + window.scrollY}px`;
  box.dataset.side = fitsBelow ? "below" : "above";
}

onPage((signal) => {
  if (!hasFinePointer()) return;

  const main = document.querySelector("main");
  if (!main) return;

  const box = document.createElement("aside");
  box.className = "preview";
  box.setAttribute("role", "tooltip");
  box.id = "link-preview";
  document.body.append(box);
  signal.addEventListener("abort", () => box.remove());

  let showTimer = 0;
  let hideTimer = 0;
  let current: HTMLElement | null = null;
  let leafTimer = 0;
  // The running simulation, stopped whenever the note closes or changes.
  let simulation: AbortController | null = null;
  signal.addEventListener("abort", () => simulation?.abort());

  const hide = () => {
    simulation?.abort();
    simulation = null;
    window.clearTimeout(showTimer);
    window.clearInterval(leafTimer);
    box.classList.remove("is-open");
    current?.removeAttribute("aria-describedby");
    current = null;
  };

  const open = (link: HTMLElement) => {
    window.clearTimeout(hideTimer);
    window.clearTimeout(showTimer);
    current = link;
    // Nothing is fetched or drawn until the pointer has rested: a pointer
    // merely crossing a PDF link used to load pdf.js and render three pages,
    // blocking the main thread mid-scroll for a preview nobody asked for.
    showTimer = window.setTimeout(async () => {
      if (current !== link) return;
      const pending = resolve(link);
      if (!pending) return;
      const preview = await pending;
      // Open with the picture in place rather than filling it in after the
      // box; but never hold a preview back more than half a second for it.
      if (preview?.image && !preview.pages) {
        await Promise.race([preload(preview.image), new Promise((r) => setTimeout(r, 500))]);
      }
      if (current !== link || !preview || (!preview.title && !preview.body)) return;
      simulation?.abort();
      simulation = null;
      render(box, preview);
      box.classList.add("is-open");
      if (preview.sim) {
        simulation = new AbortController();
        const host = box.querySelector<HTMLElement>(".preview__sim")!;
        preview.sim.mount(host.querySelector("canvas")!, host.querySelector(".preview__readout")!, simulation.signal);
      }
      place(box, link);
      box.querySelector("img")?.addEventListener("load", () => place(box, link), { once: true });
      link.setAttribute("aria-describedby", box.id);
      if (preview.pages && preview.image && !prefersReducedMotion()) leaf(link, preview);
    }, 320);
  };

  // A PDF's first pages in turn, with the counter in the foot, as plates.ts
  // leafs through an album.
  const leaf = async (link: HTMLElement, preview: Preview) => {
    const later = await preview.pages!;
    if (current !== link || !later.length) return;
    const pages = [preview.image!, ...later];
    const img = box.querySelector<HTMLImageElement>(".preview__image");
    const foot = box.querySelector<HTMLElement>(".preview__foot");
    let i = 0;
    window.clearInterval(leafTimer);
    leafTimer = window.setInterval(() => {
      if (current !== link || !img) return window.clearInterval(leafTimer);
      i = (i + 1) % pages.length;
      img.src = pages[i];
      if (foot) foot.textContent = `${preview.foot} · p. ${i + 1} of ${preview.count}`;
    }, 1400);
  };

  const scheduleHide = () => {
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, 180);
  };

  const linkFrom = (event: Event) =>
    (event.target as Element | null)?.closest?.<HTMLElement>("a[href], .gloss") ?? null;

  // The header's navigation and the footer preview too: they are where a
  // reader most often wonders what a page holds.
  const scope = (event: Event) =>
    !!(event.target as Element | null)?.closest?.("main, .site-head, .site-foot");

  document.addEventListener(
    "pointerover",
    (event) => {
      if (!scope(event)) return;
      const link = linkFrom(event);
      if (link && link !== current) {
        warm(link);
        open(link);
      }
    },
    { signal },
  );
  document.addEventListener(
    "pointerout",
    (event) => {
      if (scope(event) && linkFrom(event)) scheduleHide();
    },
    { signal },
  );
  document.addEventListener(
    "focusin",
    (event) => {
      if (!scope(event)) return;
      const link = linkFrom(event);
      if (link) open(link);
    },
    { signal },
  );
  document.addEventListener("focusout", (event) => scope(event) && scheduleHide(), { signal });

  // The reader may move into the note to follow a link inside it.
  box.addEventListener("pointerenter", () => window.clearTimeout(hideTimer), { signal });
  box.addEventListener("pointerleave", scheduleHide, { signal });

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") hide();
    },
    { signal },
  );
  window.addEventListener("scroll", () => box.classList.contains("is-open") && hide(), {
    passive: true,
    signal,
  });
});
