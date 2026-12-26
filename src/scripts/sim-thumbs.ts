/**
 * Runs the programs in their list's thumbnail column (SimList.astro), as a
 * paper's first page stands beside it. Each is mounted from sims.ts when its
 * entry nears the viewport and torn down when it leaves, at the column's size
 * rather than the preview's. The pointer still steers it.
 */
import { onPage } from "./lifecycle";

onPage((signal) => {
  const figs = [...document.querySelectorAll<HTMLElement>("[data-sim-thumb]")];
  if (!figs.length) return;

  const running = new Map<HTMLElement, AbortController>();
  const load = import("./sims");

  const start = async (fig: HTMLElement) => {
    const { simFor } = await load;
    if (signal.aborted || running.has(fig)) return;
    const sim = simFor(new URL(fig.dataset.simThumb!, location.href));
    const canvas = fig.querySelector("canvas");
    const frame = fig.querySelector<HTMLElement>(".simlist__frame");
    const readout = fig.querySelector<HTMLElement>(".simlist__readout");
    if (!sim || !canvas || !frame || !readout) return;
    const ctl = new AbortController();
    running.set(fig, ctl);
    fig.title = sim.hint;
    sim.mount.call({ ...sim, height: frame.clientHeight }, canvas, readout, ctl.signal);
  };

  const stop = (fig: HTMLElement) => {
    running.get(fig)?.abort();
    running.delete(fig);
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) (e.isIntersecting ? start : stop)(e.target as HTMLElement);
    },
    { rootMargin: "200px 0px" },
  );
  figs.forEach((f) => io.observe(f));
  signal.addEventListener("abort", () => {
    io.disconnect();
    running.forEach((c) => c.abort());
    running.clear();
  });
});
