/**
 * Live versions of the programs on /work, shown inside their hover preview
 * (previews.ts), as a PDF link shows its pages.
 *
 * Each is a small port of the repository's own model to a canvas, not a
 * recording: the light curve uses lightcurve's Orbit and area_blocked, the
 * charges step with Oganesson's velocity Verlet and its Coulomb and Lorentz
 * forces, the root finder is Numerical-Methods' newton and bisection, and the
 * diffraction figure is the Fraunhofer limit of that repository's integral.
 *
 * Monochrome, from the page's own tokens, so they sit on either theme. The
 * pointer is the only control: moving across the figure changes one
 * parameter, moving up and down another, and the readout under it says which.
 * Loaded only when such a preview first opens.
 */
import { prefersReducedMotion } from "./lifecycle";

export interface Sim {
  label: string;
  title: string;
  /** What the pointer does, set under the figure. */
  hint: string;
  height: number;
  mount(canvas: HTMLCanvasElement, readout: HTMLElement, signal: AbortSignal): void;
}

interface Ink {
  ink: string;
  soft: string;
  mute: string;
  rule: string;
  paper: string;
}

function ink(): Ink {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return { ink: v("--ink"), soft: v("--ink-soft"), mute: v("--ink-mute"), rule: v("--rule"), paper: v("--paper") };
}

/** A crisp 2D context at the device's pixel ratio; draws in CSS pixels. */
function setup(canvas: HTMLCanvasElement, height: number) {
  const width = canvas.parentElement?.clientWidth || 340;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

/** Pointer position over the canvas as fractions 0..1, kept between moves. */
function pointer(canvas: HTMLCanvasElement, signal: AbortSignal, start: [number, number], onMove: () => void) {
  const at = { x: start[0], y: start[1] };
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const r = canvas.getBoundingClientRect();
      at.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      at.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      onMove();
    },
    { signal },
  );
  return at;
}

/** requestAnimationFrame until the preview closes. */
function loop(signal: AbortSignal, frame: (t: number) => void) {
  let id = 0;
  const tick = (t: number) => {
    if (signal.aborted) return;
    frame(t);
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  signal.addEventListener("abort", () => cancelAnimationFrame(id));
}

const fmt = (x: number, d = 2) => x.toFixed(d);

/** "#rrggbb" or "rgb(…)" to [r, g, b], through a canvas so any CSS colour works. */
function rgbOf(css: string): [number, number, number] {
  const c = document.createElement("canvas").getContext("2d")!;
  c.fillStyle = css;
  const v = c.fillStyle;
  if (v.startsWith("#")) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
  const m = v.match(/[\d.]+/g)!.map(Number);
  return [m[0], m[1], m[2]];
}

function hslRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** The colour of light of a wavelength in nm (380–700), after Dan Bruton. */
function spectrum(nm: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = (645 - nm) / 65; }
  else r = 1;
  const edge = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 680 ? 0.3 + (0.7 * (700 - nm)) / 20 : 1;
  return [r, g, b].map((v) => 255 * (v * edge) ** 0.8) as [number, number, number];
}

/** A small label in the page's own face, set inside a figure. */
function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  align: CanvasTextAlign = "left",
  italic = true,
) {
  const family = getComputedStyle(document.body).fontFamily || "serif";
  ctx.font = `${italic ? "italic " : ""}10.5px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

/* ---------- lightcurve: an eclipsing binary ---------- */

const V_SUN = 4.83;
const AU_BY_R_SUN = 215.1;

function areaBlocked(r1: number, r2: number, d: number) {
  if (r1 + r2 <= d) return 0;
  if (r1 >= r2 + d) return Math.PI * r2 ** 2;
  if (r2 >= r1 + d) return Math.PI * r1 ** 2;
  const a1 = Math.acos((r1 ** 2 + d ** 2 - r2 ** 2) / (2 * r1 * d));
  const a2 = Math.acos((r2 ** 2 + d ** 2 - r1 ** 2) / (2 * r2 * d));
  return r1 ** 2 * a1 + r2 ** 2 * a2 - r1 * d * Math.sin(a1);
}

/** Orbit from lightcurve/__init__.py: sky-plane position and apparent magnitude. */
function orbit(a: number, e: number, i: number, Omega: number, omega: number) {
  const [M1, M2, R1, R2, L1, L2, D] = [1, 1, 2, 1, 1, 10, 121];
  const c = Math.cos, s = Math.sin;
  // m = (m1 @ m2 @ m3).T, the same rotation as init_conversion.
  const m3 = [[c(Omega), s(Omega), 0], [-s(Omega), c(Omega), 0], [0, 0, 1]];
  const m2 = [[1, 0, 0], [0, c(i), s(i)], [0, -s(i), c(i)]];
  const m1 = [[c(omega), s(omega), 0], [-s(omega), c(omega), 0], [0, 0, 1]];
  const mul = (A: number[][], B: number[][]) =>
    A.map((row) => B[0].map((_, j) => row.reduce((sum, v, k) => sum + v * B[k][j], 0)));
  const P = mul(mul(m1, m2), m3);
  const period = Math.sqrt(a ** 3 / (M1 + M2));

  const position = (t: number) => {
    const M = (2 * Math.PI * t) / period;
    let E = M;
    for (let n = 0; n < 12; n++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const r = [a * (Math.cos(E) - e), a * Math.sqrt(1 - e ** 2) * Math.sin(E), 0];
    // P transposed, applied to r.
    return [0, 1, 2].map((k) => P[0][k] * r[0] + P[1][k] * r[1] + P[2][k] * r[2]);
  };
  const mag = (t: number) => {
    const r = position(t);
    const d = Math.hypot(r[0], r[1]);
    const blocked = areaBlocked(R1, R2, d * AU_BY_R_SUN);
    let b = L1 + L2;
    if (r[2] < 0) b -= (blocked * L2) / Math.PI / R2 ** 2;
    else b -= (blocked * L1) / Math.PI / R1 ** 2;
    return V_SUN - 2.5 * Math.log10(b) - 5 + 5 * Math.log10(D);
  };
  return { period, position, mag, R1, R2, M1, M2 };
}

const lightcurve: Sim = {
  label: "Simulation · lightcurve",
  title: "An eclipsing binary and its light curve",
  hint: "Across: inclination. Up and down: eccentricity.",
  height: 230,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const animate = !prefersReducedMotion();
    let phase = 0.15;
    const at = pointer(canvas, signal, [0.75, 0.2], () => animate || draw());
    const a = 6 / AU_BY_R_SUN;

    const draw = () => {
      const c = ink();
      const inc = ((76 + 14 * at.x) * Math.PI) / 180;
      const e = 0.45 * at.y;
      const o = orbit(a, e, inc, 0, 0.9);
      const N = 240;
      const mags = Array.from({ length: N + 1 }, (_, k) => o.mag((k / N) * o.period));
      const lo = Math.min(...mags), hi = Math.max(...mags);
      const span = Math.max(hi - lo, 0.05);

      ctx.clearRect(0, 0, width, height);

      // The sky: the two stars as the observer sees them, the nearer drawn last.
      const skyH = 92, cx = width / 2, cy = skyH / 2;
      const scale = (skyH * 0.32) / (a * AU_BY_R_SUN);
      const r = o.position(phase * o.period).map((v) => v * AU_BY_R_SUN * scale);
      const f1 = o.M2 / (o.M1 + o.M2), f2 = o.M1 / (o.M1 + o.M2);
      const star1 = () => {
        ctx.beginPath();
        ctx.arc(cx - r[0] * f1, cy - r[1] * f1, o.R1 * scale, 0, 2 * Math.PI);
        ctx.fillStyle = c.paper;
        ctx.fill();
        ctx.strokeStyle = c.soft;
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      const star2 = () => {
        ctx.beginPath();
        ctx.arc(cx + r[0] * f2, cy + r[1] * f2, o.R2 * scale, 0, 2 * Math.PI);
        ctx.fillStyle = c.ink;
        ctx.fill();
      };
      if (r[2] < 0) { star2(); star1(); } else { star1(); star2(); }

      // The light curve, brighter upwards, with the current moment marked.
      const top = skyH + 14, bottom = height - 8, left = 4, right = width - 4;
      const X = (k: number) => left + (k / N) * (right - left);
      const Y = (m: number) => top + ((m - lo) / span) * (bottom - top);
      ctx.strokeStyle = c.rule;
      ctx.beginPath();
      ctx.moveTo(left, bottom + 0.5);
      ctx.lineTo(right, bottom + 0.5);
      ctx.stroke();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      mags.forEach((m, k) => (k ? ctx.lineTo(X(k), Y(m)) : ctx.moveTo(X(k), Y(m))));
      ctx.stroke();
      const k = Math.round(phase * N);
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(X(k), Y(mags[k]), 2.6, 0, 2 * Math.PI);
      ctx.fill();

      readout.textContent = `i = ${fmt((inc * 180) / Math.PI, 1)}°, e = ${fmt(e)}, eclipse depth ${fmt(hi - lo)} mag`;
    };

    if (animate) {
      let last = 0;
      loop(signal, (t) => {
        if (last) phase = (phase + (t - last) / 5000) % 1;
        last = t;
        draw();
      });
    } else draw();
  },
};

/* ---------- Oganesson: charges in a magnetic field ---------- */

const oganesson: Sim = {
  label: "Simulation · Oganesson",
  title: "Charges in a magnetic field",
  hint: "Across: field strength. Click to add a charge.",
  height: 220,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    // World units are metres, as in Oganesson's main.rs, scaled to fit.
    const W = 600, H = (600 * height) / width, s = width / W;
    const K_E = 8.9875517923e9, h = 1e-3, R = 5;
    interface Body { x: number; y: number; vx: number; vy: number; ax: number; ay: number; m: number; q: number; trail: number[] }
    const body = (x: number, y: number, vx: number, vy: number, q: number): Body =>
      ({ x, y, vx, vy, ax: 0, ay: 0, m: 10, q, trail: [] });
    // The scene of main.rs, moved into this frame.
    const bodies: Body[] = [body(380, H / 2, 0, -100, 1e-3), body(220, H / 2 + 10, 0, 0, -1e-2)];
    const at = pointer(canvas, signal, [0.5, 0.5], () => {});
    let sign = 1;
    canvas.addEventListener(
      "click",
      (e) => {
        if (bodies.length >= 12) bodies.shift();
        const r = canvas.getBoundingClientRect();
        const angle = Math.random() * 2 * Math.PI;
        bodies.push(body((e.clientX - r.left) / s, (e.clientY - r.top) / s, 100 * Math.cos(angle), 100 * Math.sin(angle), sign * 1e-3));
        sign = -sign;
      },
      { signal },
    );

    // Coulomb between every pair, then q v × B with B along -z.
    const force = (i: number, B: number) => {
      const a = bodies[i];
      let fx = 0, fy = 0;
      bodies.forEach((b, j) => {
        if (j === i) return;
        const dx = b.x - a.x, dy = b.y - a.y;
        const r2 = Math.max(dx * dx + dy * dy, (2 * R) ** 2);
        const f = (-K_E * a.q * b.q) / r2 / Math.sqrt(r2);
        fx += f * dx;
        fy += f * dy;
      });
      // v × (0, 0, -B) = (-vy B, vx B, 0)
      fx += a.q * (-a.vy * B);
      fy += a.q * (a.vx * B);
      return [fx / a.m, fy / a.m];
    };

    const step = (dt: number, B: number) => {
      for (let n = 0; n < Math.min(dt / h, 400); n++) {
        bodies.forEach((o, i) => {
          // Velocity Verlet, as Universe::step.
          const vx = o.vx + 0.5 * h * o.ax, vy = o.vy + 0.5 * h * o.ay;
          o.x += vx * h;
          o.y += vy * h;
          [o.ax, o.ay] = force(i, B);
          o.vx = vx + 0.5 * h * o.ax;
          o.vy = vy + 0.5 * h * o.ay;
          // Walls, so nothing leaves the figure.
          if (o.x < R || o.x > W - R) { o.vx = -o.vx; o.x = Math.min(W - R, Math.max(R, o.x)); }
          if (o.y < R || o.y > H - R) { o.vy = -o.vy; o.y = Math.min(H - R, Math.max(R, o.y)); }
        });
        // Elastic collisions between equal masses: swap the normal components.
        for (let i = 0; i < bodies.length; i++)
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i], b = bodies[j];
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
            if (d > 2 * R || d === 0) continue;
            const nx = dx / d, ny = dy / d;
            const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (rel <= 0) continue;
            a.vx -= rel * nx; a.vy -= rel * ny;
            b.vx += rel * nx; b.vy += rel * ny;
          }
      }
    };

    let last = 0;
    loop(signal, (t) => {
      const B = 2e4 * at.x;
      if (last && !prefersReducedMotion()) step(Math.min((t - last) / 1000, 0.05) * 1.5, B);
      last = t;
      const c = ink();
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = c.rule;
      ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
      for (const o of bodies) {
        o.trail.push(o.x, o.y);
        if (o.trail.length > 1200) o.trail.splice(0, 2);
        ctx.strokeStyle = c.mute;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let k = 0; k < o.trail.length; k += 2)
          k ? ctx.lineTo(o.trail[k] * s, o.trail[k + 1] * s) : ctx.moveTo(o.trail[k] * s, o.trail[k + 1] * s);
        ctx.stroke();
      }
      for (const o of bodies) {
        ctx.beginPath();
        ctx.arc(o.x * s, o.y * s, Math.max(R * s, 3), 0, 2 * Math.PI);
        ctx.fillStyle = o.q > 0 ? c.ink : c.paper;
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
      }
      readout.textContent = `B = ${fmt(B / 1000, 1)} kT into the page · filled +, hollow − · ${bodies.length} charges`;
    });
  },
};

/* ---------- Numerical-Methods: Newton against bisection ---------- */

const f = (x: number) => x ** 3 - 2 * x - 5;
/** diff_1: the central difference. */
const diff1 = (g: (x: number) => number, x: number, h: number) => (g(x + h) - g(x - h)) / (2 * h);

function newtonSteps(guess: number, tol = 1e-6, h = 1e-6) {
  const xs = [guess];
  let x = guess, dx = 2 * tol;
  while (Math.abs(dx) > tol && xs.length < 40 && Number.isFinite(x)) {
    dx = f(x) / diff1(f, x, h);
    x -= dx;
    xs.push(x);
  }
  return xs;
}

/** The real root of x³ − 2x − 5, Newton's own example. */
const ROOT = 2.0945514815423265;

/** The midpoints bisection visits on [a, b], as the repository's bisection does. */
function bisectionXs(a: number, b: number, tol = 1e-6) {
  const xs: number[] = [];
  let x = (a + b) / 2;
  while (Math.abs(a - b) > tol && xs.length < 60) {
    xs.push(x);
    if (f(x) * f(a) > 0) a = x;
    else b = x;
    x = (a + b) / 2;
  }
  return xs;
}

/** The three roots of z³ − 2z − 5: the real one, and the complex pair. */
const ROOTS: [number, number][] = [
  [ROOT, 0],
  [-ROOT / 2, 1.1359398890341],
  [-ROOT / 2, -1.1359398890341],
];

/** Newton on z³ − 2z − 5 from (x, y): which root it reaches, in how many steps, and the path. */
function newtonC(x: number, y: number, max = 40, keep = false) {
  const path: number[] = keep ? [x, y] : [];
  for (let n = 0; n < max; n++) {
    for (let r = 0; r < 3; r++) {
      const dx = x - ROOTS[r][0], dy = y - ROOTS[r][1];
      if (dx * dx + dy * dy < 1e-8) return { root: r, steps: n, path };
    }
    // f = z³ − 2z − 5, f' = 3z² − 2
    const x2 = x * x - y * y, y2 = 2 * x * y;
    const fx = x2 * x - y2 * y - 2 * x - 5, fy = x2 * y + y2 * x - 2 * y;
    const gx = 3 * x2 - 2, gy = 3 * y2;
    const d = gx * gx + gy * gy;
    if (d < 1e-14) break;
    x -= (fx * gx + fy * gy) / d;
    y -= (fy * gx - fx * gy) / d;
    if (keep) path.push(x, y);
  }
  return { root: -1, steps: max, path };
}

const numerical: Sim = {
  label: "Simulation · Numerical-Methods",
  title: "Newton's method on z³ − 2z − 5",
  hint: "Point anywhere: Newton's path from that starting guess.",
  height: 200,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const animate = !prefersReducedMotion();
    const bis = bisectionXs(0, 3).length;
    // The view: the complex plane around the three roots.
    const xr = 3.3, yr = (xr * height) / width, cx0 = 0.35;
    const toX = (re: number) => ((re - (cx0 - xr)) / (2 * xr)) * width;
    const toY = (im: number) => height / 2 - (im / (2 * yr)) * height;
    const fromXY = (px: number, py: number): [number, number] => [cx0 - xr + (px / width) * 2 * xr, ((height / 2 - py) / height) * 2 * yr];

    // The basins, drawn once per theme: each pixel coloured by the root
    // Newton reaches from it, fading towards the page the longer it takes,
    // so the fractal boundary between basins shows as fine filaments.
    const dpr = window.devicePixelRatio || 1;
    const basins = document.createElement("canvas");
    basins.width = Math.round(width * dpr);
    basins.height = Math.round(height * dpr);
    let painted = "";
    const HUES = [28, 188, 292];
    const paint = (c: Ink) => {
      const bctx = basins.getContext("2d")!;
      const W = basins.width, H = basins.height;
      const img = bctx.createImageData(W, H);
      const paper = rgbOf(c.paper);
      const dark = paper[0] + paper[1] + paper[2] < 384;
      const cols = HUES.map((h) => hslRgb(h, 0.62, dark ? 0.5 : 0.56));
      for (let py = 0; py < H; py++)
        for (let px = 0; px < W; px++) {
          const [re, im] = fromXY((px + 0.5) / dpr, (py + 0.5) / dpr);
          const { root, steps } = newtonC(re, im, 40);
          const o = 4 * (py * W + px);
          const t = root < 0 ? 0 : Math.max(0, 1 - steps / 22) ** 0.9 * 0.95;
          const col = root < 0 ? paper : cols[root];
          img.data[o] = paper[0] + (col[0] - paper[0]) * t;
          img.data[o + 1] = paper[1] + (col[1] - paper[1]) * t;
          img.data[o + 2] = paper[2] + (col[2] - paper[2]) * t;
          img.data[o + 3] = 255;
        }
      bctx.putImageData(img, 0, 0);
      painted = c.paper;
    };

    const draw = () => {
      const c = ink();
      if (painted !== c.paper) paint(c);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(basins, 0, 0, width, height);

      // Axes, faint.
      ctx.strokeStyle = c.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, toY(0) + 0.5);
      ctx.lineTo(width, toY(0) + 0.5);
      ctx.moveTo(toX(0) + 0.5, 0);
      ctx.lineTo(toX(0) + 0.5, height);
      ctx.stroke();

      // The roots.
      for (const [re, im] of ROOTS) {
        ctx.beginPath();
        ctx.arc(toX(re), toY(im), 3.5, 0, 2 * Math.PI);
        ctx.fillStyle = c.paper;
        ctx.fill();
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Newton's path from the pointer.
      const [z0r, z0i] = fromXY(at.x * width, at.y * height);
      const { root, steps, path } = newtonC(z0r, z0i, 40, true);
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k < path.length; k += 2) {
        const X = toX(path[k]), Y = toY(path[k + 1]);
        k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.stroke();
      ctx.fillStyle = c.ink;
      for (let k = 2; k < path.length; k += 2) {
        ctx.beginPath();
        ctx.arc(toX(path[k]), toY(path[k + 1]), 1.8, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(toX(z0r), toY(z0i), 3.6, 0, 2 * Math.PI);
      ctx.fill();
      label(ctx, "z₀", toX(z0r) + 6, toY(z0i) - 6, c.ink, "left", false);
      label(ctx, "Re", width - 5, toY(0) - 5, c.soft, "right");
      label(ctx, "Im", toX(0) + 5, 12, c.soft);

      const sign = z0i < 0 ? "−" : "+";
      const name = root === 0 ? "the real root 2.0946" : root > 0 ? "a complex root" : "no root";
      readout.textContent =
        root >= 0
          ? `z₀ = ${fmt(z0r)} ${sign} ${fmt(Math.abs(z0i))}i → ${name} in ${steps} steps (bisection on [0, 3]: ${bis})`
          : `z₀ = ${fmt(z0r)} ${sign} ${fmt(Math.abs(z0i))}i: Newton wanders and doesn't settle`;
    };
    const at = pointer(canvas, signal, [0.66, 0.3], () => animate || draw());
    if (animate) loop(signal, draw);
    else draw();
  },
};

/* ---------- diffraction: a circular aperture ---------- */

/** J1(x), Numerical Recipes' rational approximation. */
function besselJ1(x: number) {
  const ax = Math.abs(x);
  if (ax < 8) {
    const y = x * x;
    const p = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const q = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return p / q;
  }
  const z = 8 / ax, y = z * z, xx = ax - 2.356194491;
  const p = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const q = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * p - z * Math.sin(xx) * q);
  return x < 0 ? -ans : ans;
}

const diffraction: Sim = {
  label: "Simulation · diffraction",
  title: "Diffraction by a circular aperture",
  hint: "Across: aperture radius. Up and down: wavelength.",
  height: 180,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const side = height;
    const dpr = window.devicePixelRatio || 1;
    const n = Math.round(side * dpr);
    const img = ctx.createImageData(n, n);
    const z = 1000, screen = 0.6; // the screen spans ±0.6 at distance 1000, the repository's units

    const draw = () => {
      const c = ink();
      const [pr, pg, pb] = rgbOf(c.paper);
      const a = 0.01 + 0.05 * at.x; // the repository's aperture is 0.03
      const k = 1e6 * (0.6 + 0.9 * (1 - at.y)); // and its k is 1e6
      // Drawn in the colour of its wavelength: the repository's range of k
      // stretched over the visible spectrum, violet at the top, red below.
      const lam = (2 * Math.PI) / k, lo = (2 * Math.PI) / 1.5e6, hi = (2 * Math.PI) / 0.6e6;
      const nm = 400 + 290 * ((lam - lo) / (hi - lo));
      const [ir, ig, ib] = spectrum(nm);
      const hue = `rgb(${ir | 0}, ${ig | 0}, ${ib | 0})`;
      // Fraunhofer: I/I0 = (2 J1(u)/u)², u = k a sin θ.
      const I = (r: number) => {
        const u = (k * a * r) / Math.hypot(r, z);
        return u < 1e-9 ? 1 : ((2 * besselJ1(u)) / u) ** 2;
      };
      for (let py = 0; py < n; py++)
        for (let px = 0; px < n; px++) {
          const x = ((px + 0.5) / n - 0.5) * 2 * screen, y = ((py + 0.5) / n - 0.5) * 2 * screen;
          // A gamma lifts the faint rings into view, as the original's exponential did.
          const v = I(Math.hypot(x, y)) ** 0.3;
          const o = 4 * (py * n + px);
          img.data[o] = pr + (ir - pr) * v;
          img.data[o + 1] = pg + (ig - pg) * v;
          img.data[o + 2] = pb + (ib - pb) * v;
          img.data[o + 3] = 255;
        }
      ctx.clearRect(0, 0, width, height);
      ctx.putImageData(img, 0, 0);
      ctx.strokeStyle = c.rule;
      ctx.strokeRect(0.5, 0.5, side - 1, side - 1);
      // The first dark ring, dashed, where 2 J1(u)/u first vanishes.
      const ring = (3.8317 * z) / (k * a);
      if (ring < screen) {
        ctx.strokeStyle = c.mute;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.arc(side / 2, side / 2, (ring / screen) * (side / 2), 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // The radial profile beside it.
      const left = side + 14, right = width - 4, top = 12, bottom = height - 18;
      ctx.strokeStyle = c.rule;
      ctx.beginPath();
      ctx.moveTo(left, bottom + 0.5);
      ctx.lineTo(right, bottom + 0.5);
      ctx.stroke();
      ctx.strokeStyle = hue;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let px = 0; px <= right - left; px++) {
        const r = (px / (right - left)) * screen;
        const y = bottom - I(r) ** 0.3 * (bottom - top);
        px ? ctx.lineTo(left + px, y) : ctx.moveTo(left, y);
      }
      ctx.stroke();
      if (ring < screen) {
        const rx = left + (ring / screen) * (right - left);
        ctx.strokeStyle = c.mute;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(rx + 0.5, top);
        ctx.lineTo(rx + 0.5, bottom);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      label(ctx, "intensity", right, top + 8, c.mute, "right");
      label(ctx, "r →", right, height - 5, c.mute, "right");
      if (ring < screen) label(ctx, "dark ring", left + (ring / screen) * (right - left) + 4, top + 22, c.mute);
      label(ctx, "screen", 6, 13, c.mute);
      const first = ring;
      readout.textContent = `aperture ${fmt(a, 3)} · λ ≈ ${Math.round(nm)} nm · first dark ring at ${fmt(first, 3)}`;
    };
    const at = pointer(canvas, signal, [0.4, 0.4], draw);
    draw();
  },
};

/** Keyed by repository URL, as the /work list links them. */
const byRepo: Record<string, Sim> = {
  "github.com/bunchofcellulose/lightcurve": lightcurve,
  "github.com/bunchofcellulose/oganesson": oganesson,
  "github.com/bunchofcellulose/diffraction": diffraction,
  "github.com/bunchofcellulose/numerical-methods": numerical,
};

export function simFor(url: URL): Sim | null {
  return byRepo[(url.hostname + url.pathname).replace(/\/$/, "").toLowerCase()] ?? null;
}
