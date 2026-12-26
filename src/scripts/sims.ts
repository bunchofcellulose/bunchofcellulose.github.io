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

const numerical: Sim = {
  label: "Simulation · Numerical-Methods",
  title: "Newton against bisection on x³ − 2x − 5",
  hint: "Across: the starting guess.",
  height: 200,
  mount(canvas, readout, signal) {
    const { ctx, width, height } = setup(canvas, this.height);
    const animate = !prefersReducedMotion();
    const bis = bisectionXs(0, 3);
    // Left: the curve and Newton's tangents. Right: the error at each step,
    // on a log scale, Newton's against bisection's.
    const split = Math.round(width * 0.6);
    const [x0, x1, y0, y1] = [-2.6, 3.6, -16, 30];
    const X = (x: number) => 4 + ((x - x0) / (x1 - x0)) * (split - 12);
    const Y = (y: number) => height - 6 - ((y - y0) / (y1 - y0)) * (height - 12);
    const STEP_MS = 520;
    let shown = 0, stepAt = 0, guess = NaN, restart = true;
    // A hand on the figure restarts the iteration at once; a programmatic
    // drift (sim-thumbs.ts) is picked up only when the current run finishes.
    canvas.addEventListener("pointermove", (e) => e.isTrusted && (restart = true), { signal });

    const draw = (now = 0) => {
      const c = ink();
      const live = x0 + 0.3 + (x1 - x0 - 0.6) * at.x;
      if (restart || !animate) { guess = live; shown = 0; stepAt = now; restart = false; }
      const xs = newtonSteps(guess);
      const steps = Math.min(xs.length - 1, 12);
      if (!animate) shown = steps;
      else if (now - stepAt > STEP_MS) {
        stepAt = now;
        if (shown >= steps + 3) restart = true; // held on the answer; next run
        else shown++;
      }
      const upto = Math.min(shown, steps);
      ctx.clearRect(0, 0, width, height);

      // Axis and curve.
      ctx.lineWidth = 1;
      ctx.strokeStyle = c.rule;
      ctx.beginPath();
      ctx.moveTo(0, Y(0) + 0.5);
      ctx.lineTo(split - 6, Y(0) + 0.5);
      ctx.stroke();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let px = 0; px <= split - 8; px++) {
        const x = x0 + (px / (split - 8)) * (x1 - x0);
        px ? ctx.lineTo(X(x), Y(f(x))) : ctx.moveTo(X(x), Y(f(x)));
      }
      ctx.stroke();
      // The root, as a tick through the axis.
      ctx.beginPath();
      ctx.moveTo(X(ROOT), Y(0) - 4);
      ctx.lineTo(X(ROOT), Y(0) + 4);
      ctx.stroke();

      // Newton: up to the curve, down the tangent; the newest step in ink.
      for (let k = 0; k < upto; k++) {
        const a = xs[k], b = xs[k + 1];
        if (!Number.isFinite(b)) break;
        const fresh = k === upto - 1;
        ctx.lineWidth = 1;
        ctx.strokeStyle = c.mute;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(X(a), Y(0));
        ctx.lineTo(X(a), Y(Math.max(y0, Math.min(y1, f(a)))));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = fresh ? 1.4 : 1;
        ctx.strokeStyle = fresh ? c.ink : c.soft;
        ctx.beginPath();
        ctx.moveTo(X(a), Y(f(a)));
        ctx.lineTo(X(b), Y(0));
        ctx.stroke();
        ctx.fillStyle = c.paper;
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(X(b), Y(0), 2.2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(X(guess), Y(0), 3, 0, 2 * Math.PI);
      ctx.fill();
      label(ctx, "y = x³ − 2x − 5", 6, 13, c.mute);
      label(ctx, "x₀", X(guess), Y(0) + 15, c.soft, "center", false);
      if (Math.abs(X(guess) - X(ROOT)) > 16) label(ctx, "root", X(ROOT), Y(0) - 8, c.mute, "center");

      // Convergence: log10 |x_k − root| against k.
      const L = split + 10, R = width - 4, T = 18, B = height - 8;
      const N = Math.max(bis.length, 8);
      const KX = (k: number) => L + (k / N) * (R - L);
      const E = (x: number) => {
        const e = Math.log10(Math.max(Math.abs(x - ROOT), 1e-12));
        return T + ((1 - e) / 13) * (B - T); // from 10¹ at the top to 10⁻¹² at the bottom
      };
      ctx.strokeStyle = c.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L + 0.5, T);
      ctx.lineTo(L + 0.5, B);
      ctx.lineTo(R, B + 0.5);
      ctx.stroke();
      ctx.strokeStyle = c.mute;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      bis.forEach((x, k) => (k ? ctx.lineTo(KX(k), E(x)) : ctx.moveTo(KX(k), E(x))));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k <= upto; k++) (k ? ctx.lineTo(KX(k), E(xs[k])) : ctx.moveTo(KX(k), E(xs[k])));
      ctx.stroke();
      ctx.fillStyle = c.ink;
      for (let k = 0; k <= upto; k++) {
        ctx.beginPath();
        ctx.arc(KX(k), E(xs[k]), 1.8, 0, 2 * Math.PI);
        ctx.fill();
      }

      label(ctx, "error", L + 4, T + 8, c.mute);
      label(ctx, "step →", R, B - 4, c.mute, "right");
      label(ctx, "bisection", R, E(bis[bis.length - 1]) - 6, c.mute, "right");
      // Below bisection's line, which never gets that low: Newton's alone does.
      label(ctx, "Newton", L + 0.3 * (R - L), B - 22, c.ink);

      const root = xs.at(-1)!;
      const ok = Number.isFinite(root) && Math.abs(f(root)) < 1e-4;
      readout.textContent = ok
        ? `x₀ = ${fmt(guess)} · Newton: ${steps} steps · bisection: ${bis.length}`
        : `x₀ = ${fmt(guess)} · Newton stalls near a turning point`;
    };
    const at = pointer(canvas, signal, [0.85, 0.5], () => animate || draw());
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
    const rgb = (hex: string) => {
      const ctx2 = document.createElement("canvas").getContext("2d")!;
      ctx2.fillStyle = hex;
      const m = ctx2.fillStyle.match(/\w\w/g)!;
      return m.map((v) => parseInt(v, 16));
    };
    const draw = () => {
      const c = ink();
      const [pr, pg, pb] = rgb(c.paper), [ir, ig, ib] = rgb(c.ink);
      const a = 0.01 + 0.05 * at.x; // the repository's aperture is 0.03
      const k = 1e6 * (0.6 + 0.9 * (1 - at.y)); // and its k is 1e6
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
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1.2;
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
      readout.textContent = `a = ${fmt(a, 3)} · λ = ${fmt(((2 * Math.PI) / k) * 1e6, 1)}×10⁻⁶ · dark ring at ${fmt(first, 3)}`;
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
