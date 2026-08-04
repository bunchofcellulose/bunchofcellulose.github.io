# CLAUDE.md

Guidance for Claude Code (claude.ai/code) when working in this repository.

## Project Overview

Akshat Srivastava's personal site: an Astro 5 static site with a hand-written
design system. **No component framework, no CSS framework components.**

The visual language is an **academic preprint**: monochrome paper, one serif
face, a narrow measure, and real paper apparatus — an author block, an abstract,
a table of contents, numbered sections, numbered figures and tables, footnotes
and a bibliography.

**Restraint is the design.** No cards, no tints, no gradients, no shadows, no
accent colours. If a change adds decoration, it is probably wrong. The genre is
carried by typography and two rule weights, not by ornament.

## Development Commands

```bash
npm install
npm run dev        # localhost:4321
npm run build      # → ./dist/
npm run preview    # serve the production build
npx astro check    # type check (must stay at 0 errors)
npx astro sync     # regenerate content collection types
```

If a dependency changes and the dev server starts serving `503`s for
`node_modules/.vite/deps/*`, clear the optimizer cache: `rm -rf node_modules/.vite`
and restart.

## Architecture

- **Astro 5**, `output: "static"`, deployed to GitHub Pages via
  `.github/workflows/deploy.yml` (push to `master`).
- **Tailwind v4** via `@tailwindcss/vite` — used for *layout utilities only*.
  Every visual token is a CSS custom property; DaisyUI was removed.
- **Plain Markdown** for all content. Markdoc was removed: it existed only to
  provide a `{% Chart %}` tag, which forced the `.mdoc` extension. Charts are now
  raw HTML divs (below), so posts are ordinary `.md`.
- **Fonts are self-hosted** via `@fontsource*` packages imported in
  `global.css`. There are no third-party requests for fonts or scripts.

### The design system — `src/styles/global.css`

This file is the single source of visual truth. Read it before styling anything.

**Palette.** Monochrome and **cool**. Light is a slightly grey paper
(`#f6f7f9`) with blue-grey ink (`#2b313a`); dark is cool charcoal (`#1b1f25`)
with soft blue-grey white (`#d2d8e0`). Neither theme runs to full contrast —
no pure white, no pure black — deliberately, so neither glares. Links are
**ink-coloured and distinguished only by their underline**; there is no link
colour. Exactly two rule weights:

| Token | Weight | Use |
| --- | --- | --- |
| `--rule-strong` | 1.5px, near-black | structural rules: title rule, contents block, table top/bottom |
| `--rule` | 1px, low contrast | soft dividers: header, footer, footnote stub |

**When to rule between list entries.** Only when entries are tall enough to be
ambiguous. `ResearchList`, `ExperienceList` and `LinkList` entries run three to
five lines, so the gap between them was no larger than the gaps inside them —
they get a `--rule-soft` hairline. `ItemList` entries are two lines (bold title
with a right-set date, then a muted note) and already read as separate, so they
get whitespace only; ruling between every pair there produced a ladder. This is
the same instinct as booktabs having no interior rules.

**Type.** One serif, one mono. No sans anywhere.

- `--font-serif` — **Libertinus Serif** (the Linux Libertine successor, the
  closest freely licensed face to a LaTeX document that still reads well on
  screen). Body, headings, everything.
- `--font-mono` — Inconsolata, for dates, URLs, addresses and figure counters.

Root is `19px` because Libertinus has a modest x-height. Small caps
(`font-variant-caps: small-caps`) carry the running head, `Abstract:` /
`Keywords:` run-in labels, and page eyebrows.

**The heading scale is deliberately flat** — the largest section head is
`1.18rem` against `1rem` body, barely 1.2×. Papers don't shout. Resist making
headings bigger; hierarchy comes from numbering and rules.

**Measure.** `--measure` (34rem ≈ 68 characters) is the text column;
`--measure-wide` (46rem) is the sheet, so figures, tables and charts extend past
the text. Set by `.sheet` and `.column`.

**Numbering is automatic, via CSS counters** on `.paper` — `section`, `figure`
and `table`. Section numbers hang in the margin with no trailing period, as
LaTeX sets `\thesection`. Add a section and everything after it renumbers
itself; nothing is hard-coded. Pass `plain` to `Section` for an unnumbered one
(Contents, References, Notes).

**Shared classes:** `.sheet`, `.column`, `.paper`, `.titleblock*`, `.abstract`,
`.keywords`, `.runin`, `.smallcaps`, `.mono`, `.contents-block`, `.contents`,
`.section*`, `.subsection__heading`, `.itemlist`, `.item__*`, `.tightlist`,
`.figure*`, `.plates`, `.plate*`, `.table-wrap`, `.table__caption`, `.notes*`,
`.references*`, `.prose`.

**Tables are booktabs**: a rule above and below the header, one at the foot, and
**never a vertical or interior rule**. When a table uses row headers
(`th[scope="row"]`), the first and last rules must span *every* cell, not just
the label column.

**`.prose` is the only markdown typography system.** Two things matter:

1. Its selectors are **descendant, not direct-child**: Markdoc wraps rendered
   content in an `<article>`, so `.prose > *` only ever matches that wrapper and
   leaves paragraphs unstyled. Vertical rhythm comes from `margin-bottom` rather
   than `* + *`. Don't "simplify" these back — it silently removes all
   paragraph spacing.
2. `h2`/`h3` are numbered from their own counters, so essays read like papers.

**Tailwind's preflight resets `ul, ol { list-style: none }`**, so any list that
needs markers must ask for them explicitly (`.tightlist`, `.prose ul`,
`.notes__list` all do). If bullets vanish from a new list, this is why.

**Theme cross-fade.** The toggle adds `theme-fade` to `<html>`, which enables
300ms colour transitions on everything, then removes it after 360ms. The class is
scoped that way on purpose: a permanent global transition makes hover states and
navigation feel laggy. It is inside `prefers-reduced-motion: no-preference`.

**Two optional modes, both off by default:**

- Add `typeset` to `<body>` to switch prose to justified, first-line-indented
  paragraphs with hyphenation — how a printed paper actually sets text. The
  default is ragged-right with a blank line between paragraphs, which was an
  explicit choice for on-screen comfort.
- A `@media print` block strips the chrome and returns the page to black-on-white
  11pt, spelling out link targets. Test it before changing link styling.

### Components — `src/components/`

| Component | Role |
| --- | --- |
| `TitleBlock` | Head of the document: title, structural rule, author, hanging affiliation and contact lines, optional captioned portrait |
| `PageHead` | Head of a sub-page: eyebrow label, title, rule, lead |
| `Section` | A numbered section (`plain` for unnumbered) |
| `ItemList` | Entries as title, right-set `meta` (always a date), note. Pass `html` when the fields are pre-escaped markup |
| `Plates` | Row-justified numbered figures, used for each album's photographs |
| `SpiralCollage` | Four albums on a Fibonacci square tiling (see below) |
| `LinkList` | Annotated list of links — deliberately *not* a bibliography |
| `FaqList` | Question-and-answer entries, set as a definition list |
| `Notes` | Footnotes with a stub separator rule and ↩ backlinks |
| `ExperienceList` | Positions, set as a CV sets them |
| `ChartRuntime` | Hydrates chart divs in Markdown (below) |

Shared date helpers live in `src/lib/format.ts` (`monthYear`, `fullDate`,
`period`, `isoDate`) — reuse them rather than re-implementing formatting.

**Sub-page head text is content, not markup.** `src/lib/pagehead.ts` exposes
`pageHead(key, values?)`, which reads one entry from `pages/pages.yaml` and
returns `{label, title, lead, description}`. Every sub-page uses it for its
`PageHead` *and* its `<title>`/`<meta description>`, so there is one string per
purpose. `lead` may carry `{placeholders}`, filled from `values` — `/plates`
passes its own `{photographs}` and `{albums}` counts. An unmatched placeholder
is left verbatim so the typo shows on the page. Adding a page means adding a key
to the schema's `pages` object as well; the keys are spelled out deliberately so
a misspelling fails the build.

### Client-side scripts: bind on `astro:page-load`

`ClientRouter` (view transitions) is enabled, so **a bare inline script only
runs on the first page load**. All interactive code must bind inside an
`astro:page-load` listener, and must tear down previous listeners if it caches
state (see `Gallery.astro`'s `active.cleanup()`).

The theme is resolved by an `is:inline` script in `<head>` (dark by default) so
there is no flash of the wrong palette, and re-applied on `astro:after-swap`.

## Content

Content lives in `src/content/`, validated by Zod schemas in
`src/content.config.ts`. `src/config.ts` holds only structural config:
identity, `navLinks`, and which homepage sections are on.

| Path | Shape | Feeds |
| --- | --- | --- |
| `profile/profile.yaml` | the whole front matter and §1: `title` (the document title), `name`, `affiliation`, `contacts`, `keywords`, `portrait`, `abstract`, `introduction` (§1 paragraphs), `footnotes` | Title block + §1 |
| `pages/pages.yaml` | the head of every sub-page, keyed by page: `label` (eyebrow), `title`, `lead`, `description` | `/work`, `/blog`, `/honors`, `/plates`, `/links`, `/404` |
| `research/research.yaml` | `items[]`: papers and proposals, with `kind`, `venue`, `year`, `pdf`. Keep `note` to a sentence or two | §Research + `/work` |
| `experience/experience.yaml` | `items[]`: `role`, `org`, `orgHref`, `period`, `note` | `/work` |
| `simulations/simulations.yaml` | `items[]`: interactive pieces, with `still` or `clip` media | `/work` |
| `albums/*.yaml` | one album per file: `title`, `order`, `place`, `date`, `caption`, `cover?`, `photos[]` | Front-page collage + Appendix B |
| `honors/honors.yaml` | `featured[]` and `categories[].items[]` both hold `{title, date, note}` (the shared `honor` schema); plus `scores`, `abbreviations` | §5 + Appendix A |
| `faq/faq.yaml` | `sections[] {title, items[] {question, answer}}` | Appendix C |
| `links/links.yaml` | `sections[] {title, items[] {title, note, href}}` | `/links` |
| `projects/*.md` | title, description, dates, skills, links | `/work` |
| `blog/*.md` | title, description, publishDate, tags | `/blog` |

`profile.abstract`, `profile.introduction`, `profile.footnotes` and every page's
`lead` in `pages.yaml` are rendered with `set:html`, so they may contain inline
anchors, `<b>` and the `<sup>` footnote references. Everything else is escaped —
including a page's `label`, `title` and `description`, and `description`
especially: it is the `<meta name="description">`, where markup is a defect.

A `lead` is substituted for `{placeholders}` *before* it is rendered, so the two
features compose: `/plates` counts its own photographs and can link out in the
same sentence.

**Field names say what the field is.** They were tidied once already — `subtitle`
→ `title`, `prose` → `abstract`, `avatar` → `portrait`, honours' `meta`/`teaser`
→ `result`/`note`, and links' `name`/`blurb`/`url` → `title`/`note`/`href`, so
that every collection uses the same words for the same things (`title`, `note`,
`href`, `year`). Keep it that way. `ItemList`'s `meta` prop keeps its general
name, but every caller now fills it with a date — honours went from a placement
there to `date`, so the right-hand column means one thing on every index.

The document title (`profile.title`) is a plain declarative sentence, the way
a preprint title is set, with the name in the author slot below the rule.

### Images keep their own aspect ratio

**Nothing is cropped to a fixed shape except the collage.** Photographs run from
3:4 upright to 3:2 landscape, and a plate, an essay hero and the author portrait
are all set at the ratio of the file itself.

- **Plates are justified rows, not a grid.** `Plates.astro` measures each
  photograph at build time and passes `--plate-ar`; `.plates` is a wrapping
  flexbox where `flex-basis` *and* `flex-grow` are both proportional to that
  ratio, which is the condition for every plate in a row to resolve to the same
  height while the row fills the measure exactly. It was an `auto-fill` grid of
  4:3 cells, which cropped a third off every upright photograph.
  - The `10rem` in `flex-basis` is a target row **height**. Raising it makes
    things worse, not bigger: a row only reaches the target when full, so a large
    target puts two plates in a row and then grows them hugely. Measured on the
    real albums, 13rem gave rows of 247–405px; 10rem gives 190–239px.
  - `.plates::after` is a spacer with an enormous `flex-grow`. Without it the
    last row stretches one or two orphans across the whole sheet at several times
    the height of every row above.
- **Never pass both `width` and `height` to `Image` unless they match the
  source.** Every hero declared `1200x630` while the files ran 1.03 to 2.12, so
  the browser reserved a letterbox and reflowed once the real shape arrived. Pass
  `width` only — the height follows the file — and clamp it with
  `Math.min(image.width, N)`, because asking for more than the original returns
  the original and puts the attributes back out of step.
- **`SpiralCollage` is the deliberate exception.** Its tiles crop to squares
  because a Fibonacci subdivision *is* squares; that is the figure's geometry,
  not a judgement about the photograph. `SimulationGrid` is the other: it
  letterboxes with `object-fit: contain` on a flat panel, so mixed-ratio screen
  captures share one frame.

**Adding photographs:** drop files in `src/assets/albums/`, then add
`image: "../../assets/albums/<file>.jpg"` to a plate in the relevant
`src/content/albums/*.yaml`. A plate with no `image` renders a
`[ plate to follow ]` placeholder, so albums can be written first. To add an
album, add a file; `order` decides sequence and the first four appear in the
front-page collage. No code change needed.

**The front-page collage** is a genuine Fibonacci square tiling — a 13 × 8 frame
(ratio 1.625, within 0.5% of φ) subdivided into squares of side 8, 5 and 3 with a
2 × 3 remainder closing the figure so there is no hole. It is plain CSS grid
placement emitted at build time; there is no layout scripting. Panels are keyed
`(a)`–`(d)` **inward along the spiral**, not in reading order, and the figure
caption says so. Exactly four albums are required for the spiral; any other count
falls back to an even row.

**Charts in Markdown.** Write a raw HTML figure; there is no component to
import. Charts run on their own counter — `Chart 1`, `Chart 2` — separate from
figures and tables:

```html
<figure class="chart-figure">
<div class="chart" data-chart-height="400" data-chart='{"type":"bar","labels":[…],"datasets":[…],"legend":true}'></div>
<figcaption class="chart__caption">What the chart shows.</figcaption>
</figure>
```

The caption carries the title, so the config has no `title` key and Chart.js
draws none — one source of truth, and the number lives in the static HTML rather
than depending on the runtime.

**Table captions sit below the table**, matching figures, plates and charts.
Journals usually set table captions above; consistency within the page was
preferred here. In a component, use:

```astro
<figure class="table-figure">
  <div class="table-wrap"><table>…</table></div>
  <figcaption class="table__caption">…</figcaption>
</figure>
```

The caption lives outside `.table-wrap` so it does not scroll sideways with a
wide table. In Markdown, put a `<p class="table__caption">…</p>` on its own line
immediately **after** the table; it picks up `Table N:` from the counter.

`ChartRuntime.astro` (included by `BlogLayout`) finds every `[data-chart]`,
builds a canvas and renders it with Chart.js, reading axis and legend colours
from the theme tokens and re-rendering on a theme change. Use a **single-quoted**
attribute, since the JSON contains double quotes.

That component's script imports Chart.js, so it can finish executing *after*
`astro:page-load` has fired. It therefore renders on `DOMContentLoaded` **and**
on `astro:page-load`; `renderAll()` destroys existing instances first, so the
double call is harmless. Don't reduce it to the listener alone — the first render
silently disappears.

**`YAML` gotcha:** a bare year (`date: 2026`) parses as a number and fails the
schema. Quote free-text dates.

**Stale content store:** if a schema change makes `astro sync` fail once, the
content store can keep serving a partial collection even after the data is fixed
(an album silently missing, for instance). `rm -rf .astro node_modules/.astro`
and rebuild.

## Embeds in posts

There is no component syntax in Markdown any more. Write raw HTML — Astro passes
it through. For a chart, use the `data-chart` div above; for video or audio, an
`<iframe>` or `<video>` directly.

## Regenerating the share card

`public/og.jpg` (1200x630) is the default social preview. It is a committed file,
not generated at build time — rasterising text in CI is fragile, and this way the
card is rendered by the real design system with the real fonts.

Its source is the `/og-card` route, which reads `profile.yaml`, forces the light
theme, and sizes everything in `cqw` units against a container whose
`aspect-ratio` is exactly `1200 / 630`. That last part is what makes the capture
reliable: the layout is identical at any viewport width, so a screenshot can be
cropped to the 1200:630 aspect and scaled without distortion.

To regenerate after changing your name, title or affiliation:

1. `npm run build && npm run preview`, then open `/og-card`.
2. Screenshot the page (the card starts at the top-left corner).
3. Crop to the 1200:630 aspect and scale, e.g. with the bundled sharp:

   ```js
   sharp(shot)
     .extract({ left: 0, top: 0, width: W, height: Math.round(W * 630 / 1200) })
     .resize(1200, 630, { fit: "fill" })
     .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
     .toFile("public/og.jpg");
   ```

   `4:4:4` matters — default chroma subsampling smears coloured text edges.

`/og-card` is noindexed and filtered out of the sitemap. Pages with their own
image (essays, projects) use that instead; everything else falls back to the card.

## Conventions

- Match the existing token/class vocabulary before adding new CSS. If a value
  isn't in `global.css`, ask whether it belongs there.
- Before adding anything decorative, check it against the genre: would it appear
  in a journal article? If not, leave it out.
- Keep `npx astro check` at **0 errors**.
- `public/` holds only live assets (favicons, manifest, `assets/*.pdf`). The
  stale Hugo build output that used to live there — including a `robots.txt`
  with `Disallow: /` — has been removed. Don't reintroduce generated files here.
- **Keystatic was removed.** It was never wired up (no integration, no route,
  and its admin UI needs a server output), its config had to be kept in schema
  parity by hand for no benefit, and it accounted for 5 of 17 npm advisories.
  Content is edited directly in `src/content/`. To bring it back:
  `npm i @keystatic/astro @keystatic/core`, re-add the config mirroring
  `src/content.config.ts`, add the integration, and switch to a server output.
- **Vercel Analytics only renders on a Vercel build** (`process.env.VERCEL`).
  On GitHub Pages it would load a third-party script that can never report.
- `@astrojs/sitemap` generates `/sitemap-index.xml` (the `/projects` redirect
  stubs are filtered out); `src/pages/rss.xml.ts` serves the essay feed.
- **Astro is pinned in the 5.x line** (5.18.2). 7.x is available but is two
  majors ahead; upgrading is a deliberate migration, not routine maintenance.
  The remaining npm advisories are all in Astro's build toolchain (sharp,
  rollup, postcss) — build-time only, nothing reaches the browser.
- No maths renderer (KaTeX/MathJax) is installed. If posts start needing
  equations, that is the one paper convention still missing.
- `siteConfig.previewCount` (3) caps the homepage index sections;
  `collageCount` (4) caps the collage.
- `/work` runs Research → Experience → Projects → Simulations.
- **Index order lives in `src/lib/order.ts`**, not inline in each page, so the
  homepage previews, `/work`, `/blog` and the feed cannot drift apart.
  `byProjectRecency`: end date descending, with an open-ended project treated as
  ending later than everything finished, so ongoing work leads; ties go to the
  later start date, then to the title so the order never depends on the order the
  loader read the files in. `byPostRecency`: last revision (`updatedDate`,
  falling back to `publishDate`) descending, then publication date, then title.
- Because the writing index is ordered by revision, its dates are printed by
  `publishedAndRevised` — "Oct 2025 · rev. Mar 2026" when the two differ, plain
  "Oct 2025" when they don't. Without the second half, a post revised months
  after publication looks mis-sorted.
- §1 is running prose (`profile.introduction`, one entry per paragraph), not a
  list of bullet points. It was a bulleted highlights list once and read like a
  product datasheet; the prose replaced it.
- **There is no Interests list.** It lived inside §1 under a small-caps run-in
  label, then went away with the bullets — the introduction says the same things
  in sentences. Everything §1 renders is in `profile.yaml`.
- `profile.affiliation` is an **array**: one entry per hanging line under the
  author, as a multi-line affiliation is set in a paper.
- **Research is its own collection**, not a project. It used to be a single
  "Research & Proposals" project entry bundling three separate works; they are
  now listed individually and first on `/work`.
- The projects index lives at **`/work`** (Research → Projects → Simulations).
  `astro.config.mjs` redirects `/projects` and `/projects/[...slug]` to the new
  paths, so old links keep working; a static build emits one redirect page per
  slug.
- **Appendix A's categories use `ItemList`, not bullets.** Each award is an
  entry — the honour as the title, the year set right, one line of detail beneath
  — the same shape as `/work`, `/blog` and the §5 highlights, sharing the `honor`
  schema with `featured`. It was a set of long bulleted sentences once, each
  burying its rank mid-clause; the columns do that work now.
- **The placement lives in an honour's `title`, not in the right-hand column.**
  "International Rank 18, OPhO Open" *is* the award, so it reads as the entry's
  name; the column holds `date` — on Appendix A the awarding body and the date
  ("IISER Mohali, May 2025"), on the homepage highlights a bare year. Detail that
  won't fit — a category, a region, a round — goes in the `note`. Since the date
  prints, `title` must not repeat it.
- **Appendix A's abbreviations are footnotes, not a table.** `src/lib/abbr.ts`
  walks the listings in reading order — title, then the date column, then the
  note — and puts a `.fnref` superscript after the *first* mention of each
  abbreviation, so `honors.yaml`'s `abbreviations` order is documentation only:
  the number is the position on the page. `Notes` prints them at the foot with
  the usual ↩ backlinks. Consequences worth knowing:
  - **An abbreviation nothing cites fails the build.** A footnote with no
    reference is a defect, so the page throws rather than print an unreachable
    note. `INAO` and `RMO` were removed when this went in; neither was ever
    mentioned in an entry.
  - Matching is on word boundaries and tries the longest abbreviation first, so
    `ISI LIMIT` is never split into a stray `ISI`.
  - It is why `ItemList` takes `html`: markers have to sit *inside* a title, so
    Appendix A hands over escaped markup. `src/lib/html.ts` does the escaping for
    both sides, and every other caller still passes plain text.
  - **There is no dash between an abbreviation and its expansion.** `.notes__abbr`
    separates them three ways — mono against serif, `--ink` against the note's
    `--ink-soft`, and a wide word space — so punctuation would be a fourth
    signal doing nothing.
- **`.mono` is a fixed `0.84rem`, so it shrinks inside anything smaller than
  body text.** In the `0.9rem` footnote list it made the abbreviation smaller
  than the expansion beside it, which is why `.notes__abbr` sets its own
  `font-size` in `em`. Its `1.04em` is cap-height matching, not a round number:
  Inconsolata's caps are ~4% short of Libertinus's, and an abbreviation is all
  caps, so matching cap height is what makes the two faces sit on one line. Use
  `em` and check the caps whenever mono meets serif mid-sentence.
- **A `.fnref` marker is always regular weight and muted.** It hangs off bold
  titles in Appendix A, where inheriting the weight made it read as a numeral in
  the title rather than as apparatus.
- **Appendix A is the one index with no comparator: it is ordered by prestige,
  which is a judgement, so file order *is* the order.** A `byHonorRecency` did
  exist briefly and was removed — sorting by year buried an international
  olympiad medal under whatever happened most recently, and it could not even
  read the `date` any more once that field grew to hold the awarding body
  ("HBCSE, May 2026"). Within a category the shape is: international result,
  then national selection camp by placement, then open competitions, then
  screening exams. `scores` follows the same instinct — JEE Advanced down to the
  Grade X boards — so its caption says "most selective examination first" rather
  than "by year". Reorder these by editing the YAML; don't add a sort.
- **The FAQ is Appendix C**, at `/faq` — a page of its own, not an essay under
  `/blog`, because it is reference material that gets linked at rather than read
  once. It reuses the links page's shape (titled sections of entries) and
  `FaqList` carries no `Q:`/`A:` markers: a semibold question above ordinary text
  needs no furniture. Entries run several lines, so they are ruled, by the same
  rule that governs `LinkList`.
- The links page is **not** a bibliography. It was tried as one and read wrongly:
  these are places to visit, not works cited. Keep it a plain annotated list.

## Documentation Tools

When implementing features, use the available MCP tools rather than guessing at
APIs: `mcp__astro-docs__search_astro_docs` for Astro (routing, content
collections, view transitions, image handling).
