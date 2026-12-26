/**
 * The collage's panels, read like a contact sheet.
 *
 * Each panel is one album. Hovering (or focusing) it widens the panel's key
 * from "(b)" into the album's own label — "(b) Astronomy OCSC · Mumbai, India,
 * August 2025". If the pointer stays, the panel trades places with whatever
 * holds the large square, gliding there (a view transition), and leafs through
 * the album's photographs at full size, each cross-fading over the last while
 * the key counts "(a) 3/12 · caption". It stays there after the pointer
 * leaves: keys belong to places, so the album in the large square is now (a),
 * the one it displaced takes the old key, and the caption is relabelled.
 *
 * After a swap the panel that was displaced lands under the pointer; it is not
 * brought back up until the pointer has left it and returned, or the two would
 * trade places forever.
 *
 * The photographs are optimised at build time (SpiralCollage.astro) but only
 * requested on a panel's first hover, so the page costs nothing extra until a
 * reader shows interest.
 */
import { onPage, prefersReducedMotion } from "./lifecycle";

interface Frame {
  src: string;
  caption: string;
}

/** How long each photograph holds before the next fades in. */
const HOLD = 1400;
/** How long the pointer rests on a panel before it is brought up large. */
const DWELL = 650;

interface Panel {
  tile: HTMLElement;
  enter: () => void;
  play: () => void;
  stop: () => void;
}

onPage((signal) => {
  const collage = document.querySelector<HTMLElement>(".collage");
  if (!collage) return;
  const panels: Panel[] = [];

  for (const tile of collage.querySelectorAll<HTMLElement>(".collage__tile[data-frames]")) {
    const key = tile.querySelector<HTMLElement>(".collage__key");
    if (!key) continue;

    const frames: Frame[] = JSON.parse(tile.dataset.frames || "[]");
    // The key belongs to the place, not the album: whatever holds the large
    // square is (a), so it is read fresh each time.
    const letter = () => tile.dataset.key ?? "";
    const title = tile.dataset.title ?? "";
    const meta = tile.dataset.meta ?? "";

    // Two stacked layers, so each photograph fades in over the one before.
    tile.querySelectorAll(".collage__frame").forEach((l) => l.remove());
    const layers = [0, 1].map(() => {
      const img = document.createElement("img");
      img.className = "collage__frame";
      img.alt = "";
      img.decoding = "async";
      tile.append(img);
      return img;
    });
    signal.addEventListener("abort", () => layers.forEach((l) => l.remove()));

    let index = -1;
    let top = 0;
    let timer = 0;
    let loaded = false;

    const show = (i: number) => {
      const frame = frames[i];
      if (!frame) return;
      index = i;
      top = 1 - top;
      const layer = layers[top];
      const reveal = () => {
        // A photograph far from the panel's shape is shown whole, not cropped.
        const r = layer.naturalWidth / layer.naturalHeight || 1;
        const t = tile.clientWidth / tile.clientHeight || 1;
        layer.classList.toggle("is-fit", Math.max(r / t, t / r) > 1.35);
        layer.classList.add("is-shown");
        layers[1 - top].classList.remove("is-shown");
        key.textContent = `(${letter()}) ${i + 1}/${frames.length}${frame.caption ? ` · ${frame.caption}` : ""}`;
      };
      if (layer.src.endsWith(frame.src)) reveal();
      else {
        layer.onload = reveal;
        layer.src = frame.src;
      }
    };

    panels.push({
      tile,
      enter() {
        tile.classList.add("is-reading");
        key.textContent = `(${letter()}) ${title}${meta ? ` · ${meta}` : ""}`;
        if (!loaded) {
          // Warm the cache so the leafing never waits on the network.
          frames.forEach((f) => (new Image().src = f.src));
          loaded = true;
        }
      },
      play() {
        this.enter();
        window.clearTimeout(timer);
        window.clearInterval(timer);
        if (!frames.length || prefersReducedMotion()) return;
        timer = window.setTimeout(() => {
          show((index + 1) % frames.length);
          timer = window.setInterval(() => show((index + 1) % frames.length), HOLD);
        }, 500);
      },
      stop() {
        tile.classList.remove("is-reading");
        window.clearTimeout(timer);
        window.clearInterval(timer);
        layers.forEach((l) => l.classList.remove("is-shown"));
        key.textContent = `(${letter()})`;
      },
    });
  }
  if (!panels.length) return;

  const spiral = collage.classList.contains("collage--spiral");
  const large = () => panels.find((p) => p.tile.dataset.slot === "1");

  // While panels glide, the transition's overlay takes the pointer, so the
  // figure reports a pointerleave that the reader never made. Ignore it, and
  // look again once the glide is over.
  let moving = false;
  // `:hover` is stale right after a transition, so keep the pointer's place.
  let px = -1;
  let py = -1;
  document.addEventListener("pointermove", (e) => ((px = e.clientX), (py = e.clientY)), {
    passive: true,
    signal,
  });
  const pointerInside = () => {
    const r = collage.getBoundingClientRect();
    return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
  };

  /** Move panels between slots, gliding if the browser can. */
  const rearrange = (change: () => void) => {
    const vt = (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } })
      .startViewTransition;
    if (!vt || prefersReducedMotion()) return change();
    panels.forEach((p, i) => (p.tile.style.viewTransitionName = `collage-panel-${i}`));
    document.documentElement.classList.add("collage-moving");
    moving = true;
    const t = vt.call(document, change);
    t.finished.finally(() => {
      panels.forEach((p) => (p.tile.style.viewTransitionName = ""));
      document.documentElement.classList.remove("collage-moving");
      moving = false;
      if (!pointerInside() && !collage.contains(document.activeElement)) reset();
    });
  };

  let dwell = 0;
  let featured: Panel | null = null;
  let settling: Panel | null = null;

  const feature = (panel: Panel) => {
    const current = large();
    if (!spiral || !current || current === panel) {
      featured?.stop();
      featured = panel;
      panel.play();
      return;
    }
    current.stop();
    featured?.stop();
    settling = current;
    rearrange(() => {
      // Trade places, and with them the keys: the large square is always (a).
      const a = panel.tile.dataset;
      const b = current.tile.dataset;
      [a.slot, b.slot] = [b.slot, a.slot];
      [a.key, b.key] = [b.key, a.key];
      [a.brush, b.brush] = [b.brush, a.brush];
      current.stop();
      relabel();
    });
    featured = panel;
    panel.play();
  };

  /** The caption names the panels by key, so it follows them. */
  const caption = collage.closest("figure")?.querySelectorAll<HTMLElement>("figcaption [data-brush]");
  const relabel = () => {
    caption?.forEach((span) => {
      const panel = panels.find((p) => p.tile.dataset.key === span.dataset.brush);
      if (panel) span.textContent = `(${span.dataset.brush}) ${panel.tile.dataset.title ?? ""}`;
    });
  };

  // Leaving the figure stops the leafing, but the arrangement stays: the
  // album last brought up remains the large plate, (a), until another is.
  const reset = () => {
    if (moving) return;
    window.clearTimeout(dwell);
    panels.forEach((p) => p.stop());
    featured = null;
    settling = null;
  };

  for (const panel of panels) {
    const arrive = () => {
      if (panel === settling || panel === featured) return;
      panel.enter();
      window.clearTimeout(dwell);
      dwell = window.setTimeout(() => feature(panel), DWELL);
    };
    const depart = () => {
      if (moving) return;
      if (panel === settling) settling = null;
      if (panel !== featured) {
        window.clearTimeout(dwell);
        panel.stop();
      }
    };
    panel.tile.addEventListener("pointerenter", arrive, { signal });
    panel.tile.addEventListener("pointerleave", depart, { signal });
    panel.tile.addEventListener("focus", arrive, { signal });
  }
  collage.addEventListener("pointerleave", reset, { signal });
  collage.addEventListener(
    "focusout",
    (e) => {
      if (!collage.contains(e.relatedTarget as Node)) reset();
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    window.clearTimeout(dwell);
    panels.forEach((p) => p.stop());
  });
});
