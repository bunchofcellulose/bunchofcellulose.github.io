// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// Deploys go to GitHub Pages; the Vercel URL is used when Vercel builds it.
const GITHUB_URL = "https://bunchofcellulose.github.io";
const VERCEL_URL = "https://bunchofcells.vercel.app";
// The GitHub Pages address is canonical everywhere, the Vercel copy included:
// two hosts each claiming to be the original split a name's search ranking
// between them. VERCEL_URL is kept for reference.
void VERCEL_URL;
const site = GITHUB_URL;

// https://astro.build/config
export default defineConfig({
  site,

  integrations: [
    sitemap({
      // /projects only exists to redirect to /work; /og-card is the authoring
      // surface for the share card, not a page.
      filter: (page) =>
        !page.includes("/projects") && !page.includes("/og-card"),
    }),
  ],

  // Maths in every `.md` — `$x$` inline, `$$…$$` display. KaTeX renders at build
  // time to plain HTML, so no script ships and nothing is fetched at runtime; the
  // stylesheet and its fonts are self-hosted from the npm package by `global.css`,
  // like every other face here. `strict: false` downgrades KaTeX's warnings (an
  // unknown macro, a Unicode character outside its tables) from a thrown error
  // that would fail the whole build to a console note, so one typo in one essay
  // cannot take the site down.
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [[rehypeKatex, { strict: false, throwOnError: false }]],
  },

  // The projects index became /work when research was split out of it. Keep the
  // old paths alive; in a static build Astro emits a redirecting HTML page for
  // each, including one per project slug.
  redirects: {
    "/projects": "/work",
    "/projects/[...slug]": "/work/[...slug]",
  },

  vite: {
    plugins: [tailwindcss()],

    optimizeDeps: {
      // Pre-bundle Chart.js when the dev server starts instead of letting Vite
      // discover it on first request. Discovered lazily, it 503s for a second or
      // two while the optimiser runs, the chart module fails to import, and the
      // chart silently renders as an empty box until a reload. Production is
      // unaffected — there the dependency is bundled at build time.
      // pdf.js (PDF previews on /demo) is the same case: it is imported lazily
      // on the first hover, too late for the optimiser to find it in time.
      include: ["chart.js", "pdfjs-dist"],
    },
  },

  output: "static",
});
