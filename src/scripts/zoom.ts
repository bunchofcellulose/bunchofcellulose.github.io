/**
 * Figures that can be looked at closely.
 *
 * Click to enlarge. A figure's photograph (the portrait, the plate in a
 * viewer, an essay's figure, an image in prose) grows out of its place on the
 * page to fill the window, caption beneath, and shrinks back into place on a
 * click, Escape or scroll — one element carried across by a view transition,
 * so it is the same picture moving rather than a copy fading in. Without view
 * transitions it simply fades.
 *
 * Crop marks. Over the large photographs (a plate in its viewer, an essay's
 * figure) a printer's crop marks draw in at the corners, with a proof line in
 * mono beneath: "3:4 · 1400 × 1867 px". Fine pointers only.
 */
import { onPage, hasFinePointer, prefersReducedMotion } from "./lifecycle";

const ZOOMABLE =
  ".titleblock__portrait img, .viewer__img, .essay__figure img, .prose img, .figure img";
const LOUPE = ".viewer__img, .essay__figure img, .prose img";

type VT = (cb: () => void) => { finished: Promise<void> };

function captionFor(img: HTMLImageElement): string {
  const viewer = img.closest(".viewer");
  if (viewer) return viewer.querySelector(".viewer__caption")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  return (
    img.closest("figure")?.querySelector("figcaption")?.textContent?.replace(/\s+/g, " ").trim() ??
    img.alt
  );
}

onPage((signal) => {
  const vt = (document as Document & { startViewTransition?: VT }).startViewTransition;
  const glide = (change: () => void) => {
    if (!vt || prefersReducedMotion()) return change();
    document.documentElement.classList.add("zooming");
    vt.call(document, change).finished.finally(() =>
      document.documentElement.classList.remove("zooming"),
    );
  };

  // ---- Click to enlarge ----------------------------------------------------
  const overlay = document.createElement("div");
  overlay.className = "zoom";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  const big = document.createElement("img");
  big.className = "zoom__img";
  big.alt = "";
  const cap = document.createElement("p");
  cap.className = "zoom__caption";
  overlay.append(big, cap);
  document.body.append(overlay);
  signal.addEventListener("abort", () => overlay.remove());

  let source: HTMLImageElement | null = null;

  const open = (img: HTMLImageElement) => {
    source = img;
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    cap.textContent = captionFor(img);
    img.style.viewTransitionName = "zoom-figure";
    glide(() => {
      img.style.viewTransitionName = "";
      big.style.viewTransitionName = "zoom-figure";
      overlay.hidden = false;
    });
  };

  const close = () => {
    if (overlay.hidden || !source) return;
    const img = source;
    glide(() => {
      big.style.viewTransitionName = "";
      overlay.hidden = true;
      img.style.viewTransitionName = "zoom-figure";
    });
    // Clear the name once the glide has used it, so two figures never share it.
    window.setTimeout(() => (img.style.viewTransitionName = ""), 700);
    source = null;
  };

  document.addEventListener(
    "click",
    (e) => {
      const img = (e.target as Element).closest?.<HTMLImageElement>(ZOOMABLE);
      if (!img || img.closest("a") || !img.classList.contains("is-shown") && img.matches(".viewer__img")) return;
      e.preventDefault();
      e.stopPropagation();
      open(img);
    },
    { signal, capture: true },
  );
  overlay.addEventListener("click", close, { signal });
  document.addEventListener("keydown", (e) => e.key === "Escape" && close(), { signal });
  window.addEventListener("wheel", close, { passive: true, signal });

  // ---- Crop marks -----------------------------------------------------------
  // Over a large photograph, a printer's crop marks draw in at its corners and
  // a proof line gives its shape and size, as a plate is checked for press.
  if (!hasFinePointer()) return;
  const proof = document.createElement("div");
  proof.className = "proof";
  proof.setAttribute("aria-hidden", "true");
  for (const corner of ["tl", "tr", "bl", "br"]) {
    const mark = document.createElement("span");
    mark.className = `proof__mark proof__mark--${corner}`;
    proof.append(mark);
  }
  const spec = document.createElement("span");
  spec.className = "proof__spec";
  proof.append(spec);
  document.body.append(proof);
  signal.addEventListener("abort", () => proof.remove());

  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const ratio = (w: number, h: number) => {
    // Name the common print ratios; anything else as a decimal.
    for (const [a, b] of [[1, 1], [4, 3], [3, 2], [16, 9], [5, 4], [3, 4], [2, 3], [9, 16], [4, 5]]) {
      if (Math.abs(w / h - a / b) < 0.012) return `${a}:${b}`;
    }
    const g = gcd(w, h);
    return w / g < 40 ? `${w / g}:${h / g}` : (w / h).toFixed(2);
  };

  let over: HTMLImageElement | null = null;
  const place = () => {
    if (!over) return;
    const r = over.getBoundingClientRect();
    proof.style.transform = `translate(${r.left}px, ${r.top}px)`;
    proof.style.width = `${r.width}px`;
    proof.style.height = `${r.height}px`;
  };
  const hide = () => {
    proof.classList.remove("is-shown");
    over = null;
  };
  document.addEventListener(
    "pointerover",
    (e) => {
      const img = (e.target as Element).closest?.<HTMLImageElement>(LOUPE);
      if (!img || !overlay.hidden || img.closest("a") || (img.matches(".viewer__img") && !img.classList.contains("is-shown"))) {
        if (over) hide();
        return;
      }
      if (img === over) return;
      over = img;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      spec.textContent = w && h ? `${ratio(w, h)} · ${w} × ${h} px` : "";
      place();
      // Restart the draw-in for each new photograph.
      proof.classList.remove("is-shown");
      void proof.offsetWidth;
      proof.classList.add("is-shown");
    },
    { signal },
  );
  document.addEventListener(
    "pointerout",
    (e) => {
      if (over && !over.contains(e.relatedTarget as Node)) hide();
    },
    { signal },
  );
  window.addEventListener("scroll", place, { passive: true, signal });
  // The viewer swaps photographs under a still pointer; follow the swap.
  document.addEventListener("click", () => window.setTimeout(hide, 0), { signal });
});
