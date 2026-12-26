/**
 * Live versions of the programs on /work, shown inside their hover preview
 * (previews.ts), as a PDF link shows its pages.
 *
 * Each is a small port of the repository's own model to a canvas, not a
 * recording: the light curve uses lightcurve's Orbit and area_blocked, the
 * charges step with Oganesson's velocity Verlet and its Coulomb and Lorentz
 * forces, the integral is Numerical-Methods' composite Simpson's rule, and the
 * diffraction figure is the Fraunhofer pattern (the aperture's Fourier
 * transform, squared) of a window shaped like the Claude mark.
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

/** The integrand: a damped wave over [0, 6], positive throughout. */
const g = (x: number) => 1.25 + Math.sin(2.4 * x) * Math.exp(-0.25 * x);
const G_A = 0, G_B = 6;

/** Composite Simpson's rule with n (even) intervals, as the repository's simpson. */
function simpson(n: number) {
  const h = (G_B - G_A) / n;
  let sum = g(G_A) + g(G_B);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * g(G_A + i * h);
  return (sum * h) / 3;
}

const numerical: Sim = {
  label: "Simulation · Numerical-Methods",
  title: "Simpson's rule",
  hint: "Across: the number of intervals.",
  height: 200,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const yMax = 2.4;
    const X = (x: number) => ((x - G_A) / (G_B - G_A)) * width;
    const Y = (y: number) => height - 6 - (y / yMax) * (height - 12);
    const exact = simpson(4096);

    const draw = () => {
      const c = ink();
      const n = 2 * Math.max(1, Math.min(10, Math.round(1 + at.x * 9))); // 2, 4, …, 20
      const h = (G_B - G_A) / n;
      ctx.clearRect(0, 0, width, height);

      // Simpson's parabolas, one through each three points, shaded to the axis.
      ctx.beginPath();
      ctx.moveTo(X(G_A), Y(0));
      for (let i = 0; i < n; i += 2) {
        const x0 = G_A + i * h, x1 = x0 + h, x2 = x0 + 2 * h;
        const y0 = g(x0), y1 = g(x1), y2 = g(x2);
        for (let t = 0; t <= 24; t++) {
          const x = x0 + (t / 24) * 2 * h;
          // Lagrange through (x0, y0), (x1, y1), (x2, y2)
          const p =
            (y0 * (x - x1) * (x - x2)) / (2 * h * h) -
            (y1 * (x - x0) * (x - x2)) / (h * h) +
            (y2 * (x - x0) * (x - x1)) / (2 * h * h);
          ctx.lineTo(X(x), Y(p));
        }
      }
      ctx.lineTo(X(G_B), Y(0));
      ctx.closePath();
      ctx.fillStyle = c.rule;
      ctx.fill();
      ctx.strokeStyle = c.mute;
      ctx.lineWidth = 1;
      ctx.stroke();

      // The panel edges, and the function itself on top.
      ctx.strokeStyle = c.mute;
      ctx.beginPath();
      for (let i = 1; i < n; i += 2) {
        ctx.moveTo(X(G_A + (i + 1) * h) + 0.5, Y(0));
        ctx.lineTo(X(G_A + (i + 1) * h) + 0.5, Y(g(G_A + (i + 1) * h)));
      }
      ctx.stroke();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let px = 0; px <= width; px++) {
        const x = G_A + (px / width) * (G_B - G_A);
        px ? ctx.lineTo(px, Y(g(x))) : ctx.moveTo(px, Y(g(x)));
      }
      ctx.stroke();
      ctx.fillStyle = c.ink;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.arc(X(G_A + i * h), Y(g(G_A + i * h)), 2, 0, 2 * Math.PI);
        ctx.fill();
      }
      const est = simpson(n);
      readout.textContent = `n = ${n}: ${est.toFixed(6)} (exact ${exact.toFixed(6)})`;
    };
    const at = pointer(canvas, signal, [0.15, 0.5], draw);
    draw();
  },
};

/* ---------- diffraction: a window shaped like the Claude mark ---------- */

/** In-place radix-2 FFT of (re, im), length a power of two. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}

/** The aperture: a starburst of tapered rays of uneven length, after the Claude mark. */
function drawMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const LENGTHS = [1, 0.78, 0.92, 0.7, 0.96, 0.82, 0.74, 1, 0.86, 0.72, 0.9];
  ctx.beginPath();
  LENGTHS.forEach((len, i) => {
    const th = (i / LENGTHS.length) * 2 * Math.PI - Math.PI / 2 + (i % 2 ? 0.05 : -0.03);
    const tip = r * len, w0 = r * 0.16, w1 = r * 0.075;
    const ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
    ctx.moveTo(cx + vx * w0, cy + vy * w0);
    ctx.lineTo(cx + ux * tip + vx * w1, cy + uy * tip + vy * w1);
    ctx.arc(cx + ux * tip, cy + uy * tip, w1, th + Math.PI / 2, th - Math.PI / 2, true);
    ctx.lineTo(cx - vx * w0, cy - vy * w0);
    ctx.closePath();
  });
  ctx.moveTo(cx + r * 0.22, cy);
  ctx.arc(cx, cy, r * 0.22, 0, 2 * Math.PI);
  ctx.fill("nonzero");
}

/** |F|² of the aperture on an N × N grid, centred, as log intensity in 0..1. */
let markPattern: Float32Array | null = null;
const N_FFT = 256;
function pattern() {
  if (markPattern) return markPattern;
  const N = N_FFT;
  const off = document.createElement("canvas");
  off.width = off.height = N;
  const o = off.getContext("2d")!;
  o.fillStyle = "#fff";
  drawMark(o, N / 2, N / 2, N * 0.11);
  const px = o.getImageData(0, 0, N, N).data;
  const re = new Float64Array(N * N), im = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) re[i] = px[4 * i] / 255;
  const rr = new Float64Array(N), ri = new Float64Array(N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) { rr[x] = re[y * N + x]; ri[x] = im[y * N + x]; }
    fft(rr, ri);
    for (let x = 0; x < N; x++) { re[y * N + x] = rr[x]; im[y * N + x] = ri[x]; }
  }
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) { rr[y] = re[y * N + x]; ri[y] = im[y * N + x]; }
    fft(rr, ri);
    for (let y = 0; y < N; y++) { re[y * N + x] = rr[y]; im[y * N + x] = ri[y]; }
  }
  const out = new Float32Array(N * N);
  let max = 0;
  for (let i = 0; i < N * N; i++) max = Math.max(max, re[i] * re[i] + im[i] * im[i]);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = ((y + N / 2) % N) * N + ((x + N / 2) % N); // shift the zero frequency to the centre
      const I = (re[i] * re[i] + im[i] * im[i]) / max;
      out[y * N + x] = Math.max(0, 1 + Math.log10(I + 1e-12) / 3.2); // 3.2 decades of brightness
    }
  return (markPattern = out);
}

const diffraction: Sim = {
  label: "Simulation · diffraction",
  title: "Diffraction through a Claude-shaped window",
  hint: "Across: turn the window. Up and down: wavelength.",
  height: 180,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(width * dpr), H = Math.round(height * dpr);
    const img = ctx.createImageData(W, H);
    const P = pattern(), N = N_FFT;

    const draw = () => {
      const c = ink();
      const [pr, pg, pb] = rgbOf(c.paper), [ir, ig, ib] = rgbOf(c.ink);
      const th = at.x * (2 * Math.PI) / 11; // the mark repeats every eleventh of a turn
      const zoom = (0.8 + 1.2 * at.y) * (H / N) * 2.2; // longer wavelength spreads the pattern wider
      const cos = Math.cos(th), sin = Math.sin(th);
      for (let py = 0; py < H; py++)
        for (let px = 0; px < W; px++) {
          const dx = (px - W / 2) / zoom, dy = (py - H / 2) / zoom;
          // Bilinear between the four nearest samples of the transform.
          const u = N / 2 + dx * cos + dy * sin, v = N / 2 - dx * sin + dy * cos;
          const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
          let val = 0;
          if (u0 >= 0 && u0 < N - 1 && v0 >= 0 && v0 < N - 1) {
            const i = v0 * N + u0;
            val = (P[i] * (1 - fu) + P[i + 1] * fu) * (1 - fv) + (P[i + N] * (1 - fu) + P[i + N + 1] * fu) * fv;
            val = val ** 1.4;
          }
          const o = 4 * (py * W + px);
          img.data[o] = pr + (ir - pr) * val;
          img.data[o + 1] = pg + (ig - pg) * val;
          img.data[o + 2] = pb + (ib - pb) * val;
          img.data[o + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
      // The window itself, small, in the corner.
      ctx.save();
      ctx.translate(16, height - 16);
      ctx.rotate(th);
      ctx.fillStyle = c.mute;
      drawMark(ctx, 0, 0, 10);
      ctx.restore();
      readout.textContent = `window turned ${Math.round((th * 180) / Math.PI)}°`;
    };
    const at = pointer(canvas, signal, [0.3, 0.4], draw);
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
