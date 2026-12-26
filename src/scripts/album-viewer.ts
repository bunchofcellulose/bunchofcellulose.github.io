/**
 * The plate viewer on /plates (Plates.astro).
 *
 * Resting on a frame of an album's contact sheet brings it up in the viewer
 * above, where it stays after the pointer moves on (clicking does the same).
 * The large plate itself enlarges on click (zoom.ts). ← and → step through the album while the pointer or focus is in
 * it, and a click on the large plate moves to the next. Each photograph cross-
 * fades over the last, and the caption follows: "Plate 2.3: caption  3 / 12".
 */
import { onPage } from "./lifecycle";

onPage((signal) => {
  for (const album of document.querySelectorAll<HTMLElement>("[data-album]")) {
    const viewer = album.querySelector<HTMLElement>("[data-viewer]");
    if (!viewer) continue;
    const frames = [...album.querySelectorAll<HTMLButtonElement>("button.plate__frame")];
    const layers = [...viewer.querySelectorAll<HTMLImageElement>(".viewer__img")];
    const num = viewer.querySelector<HTMLElement>(".viewer__num")!;
    const text = viewer.querySelector<HTMLElement>(".viewer__text")!;
    const count = viewer.querySelector<HTMLElement>(".viewer__count")!;
    const total = album.querySelectorAll(".plate").length;

    let chosen = frames.findIndex((f) => f.classList.contains("is-current"));
    let shown = chosen;
    let top = 0;
    let dwell = 0;

    const show = (i: number) => {
      const f = frames[i];
      if (!f || i === shown) return;
      shown = i;
      top = 1 - top;
      const layer = layers[top];
      const reveal = () => {
        if (shown !== i) return;
        layer.classList.add("is-shown");
        layers[1 - top].classList.remove("is-shown");
        layer.alt = f.dataset.caption ?? "";
        layer.removeAttribute("aria-hidden");
        layers[1 - top].alt = "";
        layers[1 - top].setAttribute("aria-hidden", "true");
      };
      layer.width = Number(f.dataset.width);
      layer.height = Number(f.dataset.height);
      if (layer.getAttribute("src") === f.dataset.full && layer.complete) reveal();
      else {
        layer.onload = reveal;
        layer.src = f.dataset.full!;
      }
      num.textContent = `${f.dataset.label}:`;
      text.textContent = f.dataset.caption ?? "";
      count.textContent = `${Number(f.dataset.index) + 1} / ${total}`;
      frames.forEach((x) => x.classList.toggle("is-current", x === f));
    };

    const choose = (i: number) => {
      chosen = (i + frames.length) % frames.length;
      frames.forEach((x, j) => x.setAttribute("aria-pressed", String(j === chosen)));
      show(chosen);
    };

    frames.forEach((f, i) => {
      f.addEventListener(
        "pointerenter",
        () => {
          // Warm the cache, then show it if the pointer stays a moment.
          new Image().src = f.dataset.full!;
          window.clearTimeout(dwell);
          dwell = window.setTimeout(() => choose(i), 50);
        },
        { signal },
      );
      f.addEventListener("click", () => choose(i), { signal });
      f.addEventListener("focus", () => choose(i), { signal });
    });

    for (const b of viewer.querySelectorAll<HTMLButtonElement>("[data-step]")) {
      b.addEventListener(
        "click",
        () => {
          window.clearTimeout(dwell);
          choose(shown + Number(b.dataset.step));
        },
        { signal },
      );
    }

    // Fetch the album's large plates once it is near the screen, so resting on
    // a frame shows it at once rather than after a download.
    const warm = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        warm.disconnect();
        for (const f of frames) new Image().src = f.dataset.full!;
      },
      { rootMargin: "400px 0px" },
    );
    warm.observe(album);
    signal.addEventListener("abort", () => warm.disconnect());


    // Moving off the sheet keeps whatever was last rested on: the viewer
    // never snaps back to an earlier choice.
    const sheet = album.querySelector(".plates--sheet")!;
    sheet.addEventListener("pointerleave", () => window.clearTimeout(dwell), { signal });

    let inside = false;
    album.addEventListener("pointerenter", () => (inside = true), { signal });
    album.addEventListener("pointerleave", () => (inside = false), { signal });
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        if (!inside && !album.contains(document.activeElement)) return;
        e.preventDefault();
        window.clearTimeout(dwell);
        choose(shown + (e.key === "ArrowRight" ? 1 : -1));
        if (album.contains(document.activeElement)) frames[chosen].focus();
      },
      { signal },
    );
  }
});
