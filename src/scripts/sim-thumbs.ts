/**
 * Runs the programs in their list's thumbnail column (SimList.astro), as a
 * paper's first page stands beside it. Each is mounted from sims.ts when its
 * entry nears the viewport and torn down when it leaves, at the column's size
 * rather than the preview's, with its readout set underneath.
 *
 * Left alone, a figure is steered slowly along a closed path through its
 * parameters, so it is seen changing without anyone touching it; the pointer
 * takes over the moment it enters, and the drift resumes from where the
 * pointer left. No drift under reduced motion.
 */
import { onPage, prefersReducedMotion } from "./lifecycle";

onPage((signal) => {
  const figs = [...document.querySelectorAll<HTMLElement>("[data-sim-thumb]")];
  if (!figs.length) return;

  const running = new Map<HTMLElement, AbortController>();
  const load = import("./sims");
  const drift = !prefersReducedMotion();

  const start = async (fig: HTMLElement, index: number) => {
    const { simFor } = await load;
    if (signal.aborted || running.has(fig)) return;
    const sim = simFor(new URL(fig.dataset.simThumb!, location.href));
    const canvas = fig.querySelector("canvas");
    const frame = fig.querySelector<HTMLElement>(".simlist__frame");
    const readout = fig.querySelector<HTMLElement>(".simlist__readout");
    if (!sim || !canvas || !frame || !readout) return;
    const ctl = new AbortController();
    running.set(fig, ctl);
    sim.mount.call({ ...sim, height: frame.clientHeight }, canvas, readout, ctl.signal);
    if (drift) steer(canvas, index, ctl.signal);
  };

  /** Feed the figure pointer positions along a slow Lissajous curve. */
  const steer = (canvas: HTMLCanvasElement, index: number, stop: AbortSignal) => {
    let held = false;
    let t = index * 2.1; // each figure starts at a different point on its path
    let last = 0;
    canvas.addEventListener("pointerenter", () => (held = true), { signal: stop });
    canvas.addEventListener("pointerleave", () => (held = false), { signal: stop });
    const tick = (now: number) => {
      if (stop.aborted) return;
      if (!held) {
        if (last) t += (now - last) / 1000;
        const x = 0.5 + 0.42 * Math.sin(t * 0.31);
        const y = 0.5 + 0.38 * Math.sin(t * 0.19 + 1.3);
        const r = canvas.getBoundingClientRect();
        canvas.dispatchEvent(
          new PointerEvent("pointermove", { clientX: r.left + x * r.width, clientY: r.top + y * r.height }),
        );
      }
      last = held ? 0 : now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const stopFig = (fig: HTMLElement) => {
    running.get(fig)?.abort();
    running.delete(fig);
  };

  // A new width (a phone turned, a window resized) redraws at that width.
  const widths = new WeakMap<Element, number>();
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const fig = e.target.closest<HTMLElement>("[data-sim-thumb]")!;
      const w = Math.round(e.contentRect.width);
      const before = widths.get(e.target);
      widths.set(e.target, w);
      if (before === undefined || before === w || !running.has(fig)) continue;
      stopFig(fig);
      start(fig, figs.indexOf(fig));
    }
  });
  figs.forEach((f) => {
    const frame = f.querySelector(".simlist__frame");
    if (frame) ro.observe(frame);
  });

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const fig = e.target as HTMLElement;
        if (e.isIntersecting) start(fig, figs.indexOf(fig));
        else stopFig(fig);
      }
    },
    { rootMargin: "100px 0px" },
  );
  figs.forEach((f) => io.observe(f));
  signal.addEventListener("abort", () => {
    io.disconnect();
    ro.disconnect();
    running.forEach((c) => c.abort());
    running.clear();
  });
});
