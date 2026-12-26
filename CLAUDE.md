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

**Palette.** Monochrome and **neutral**: light is a soft white (`#fbfbfb`)
with near-black ink (`#1c1c1c`); dark is a deep charcoal (`#101010`) with soft
white ink (`#e4e4e4`). No hue either way. History: a cool slate grey-blue was
called "vibecoded" (slate is what an assistant reaches for when asked for
something restrained); a warm paper read as greenish; a neutral grey
(`#f7f7f6` / `#1a1a1a`) was tried too. Links are
**ink-coloured and distinguished only by their underline**; there is no link
colour. Neither theme runs to pure white or black.

**There is one palette.** A paper-colour button (Soft white, White, Ivory,
Grey) existed briefly to choose this one and was removed once soft white and
the deep charcoal were picked; the head script clears any stored
`localStorage.palette` left behind.

Exactly two rule weights:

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
| `Plates` | One album on `/plates`: a large plate viewer over a row-justified contact sheet |
| `Glossary` | The abbreviation glossary JSON for `glossary.ts` |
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

### The interactive layer (on every page)

`Layout`'s `interactive` prop defaults to `true` (a page can pass
`interactive={false}` to opt out): it puts `interactive` on `<body>`, renders the folio bar and the footer's "View source" button, and
loads `components/Interactions.astro`. Every effect is an existing paper device
made to respond, not decoration. Styles are `global.css` §16; scripts are
`src/scripts/`, one per feature, all registered through `lifecycle.ts`'s
`onPage(init)`. It hands each init an `AbortSignal` that fires on navigation
(bind listeners with `{ signal }`) and **skips every init on a page without
`body.interactive`**, because under ClientRouter the bundle stays loaded on a
page that opts out. It was trialled on a `/demo` copy of the homepage first;
that page is gone now that the layer is live everywhere.

**There is no fixed running-head line under the header any more.** `runningHead`
now only feeds the folio (the bar that slides in on scroll): sub-pages and essays
pass their own title, the homepage passes nothing and the author's name stands
there.

| Script | What it does |
| --- | --- |
| `folio.ts` | Running head that slides in past the title: title, current `§N` and a 1.5px rule that fills as you read; on essays, minutes left. (A "p. N of M" count of viewports was removed as decoration posing as data.) |
| `previews.ts` | Hover/focus previews (gwern-style): `.fnref` → the footnote, `#section` anchors → heading and first entry, same-site page links → that page's label, `h1`, meta description and its numbered sections as a two-column contents (an essay: its date line and reading time; `/page#id`: that section's heading and first entry), fetched and cached. Header and footer links preview too. Fine pointers only |
| `sims.ts` | Live simulations shown in the hover preview of a repository link on /work's Software section (lightcurve, Oganesson, diffraction, Numerical-Methods), each a canvas port of that repository's own model. Keyed by repo URL; loaded on first use; pointer-driven, monochrome from the ink tokens |
| `permalinks.ts` | Hanging section number turns to `§` on hover; a click copies the section's URL |
| `source-view.ts` | `\` (or the footer button) shows the page as LaTeX: `\section{…}`, `\begin{abstract}` and so on, drawn with CSS pseudo-elements under `html[data-source]`. Escape compiles it back |
| `cite.ts` | Select a passage in `main` → a "Quote · Cite" strip: Quote copies it with author, title, `§N` and a section link; Cite copies BibTeX. (Removed in the Dec 2026 trim and restored at the owner's request: keep it.) |
| `brush.ts` | Linked highlighting: inside `[data-brush-group]`, elements sharing a `data-brush` key light up together (collage panel ↔ its caption key) |
| `plates.ts` | Collage panels: hover widens the key into "(b) Album · place, date"; resting brings the panel up into the large square, where it cross-fades through the album ("(a) 3/7 · caption") — see below. Frames come from `SpiralCollage` when a caller passes `frames`, fetched on first hover |
| `album-viewer.ts` | `/plates`: the viewer over each album's contact sheet (below) |
| `zoom.ts` | Click a figure's photograph (portrait, viewer plate, essay figure, prose image — never one inside a link) and it glides out to fill the window via a view transition (`zoom-figure`, `html.zooming`), caption beneath; click, Escape or scroll glides it back. Over the viewer plate and essay figures, printer's crop marks draw in at the corners with a mono proof line ("4:3 · 1400 × 1050 px"); a magnifying loupe was tried and removed |
| `paper-thumbs.ts` | Fallback only: draws a research paper's first page in the browser for an entry whose build-time render failed (`a[data-pdf-thumb]` is set only then), small, in idle time, cached in localStorage |
| `focus-dim.ts` | Focus by subtraction: the entry under the pointer keeps `.is-focus`, its list `.has-focus`, and siblings drop to 45%. A class rather than `:has(:hover)` so the gap between entries keeps the last entry focused; with `:hover`, scrolling past entries flashed the whole list on and off |
| `scrolling.ts` | Only while the page is *flicked* (smoothed speed over 2.2 px/ms, burst past 450px — a slow or short scroll is someone reading, and pausing hover then broke their flow), `html.is-scrolling` sets `pointer-events: none` on `main` and the collage until it has been still 180ms, so text sliding under a still pointer doesn't flicker through every hover state. Also gives every off-site link, and every same-site PDF (CV, portfolio, papers, booklets), `target="_blank"` |
| `filter.ts` | Keyword filters inside `[data-filter-scope]` (the writing index) |
| `glossary.ts` | Wraps abbreviations from a page's `<script type="application/json" id="glossary">` in `.gloss` (expansion via the preview), and makes `.keywords [data-keyword]` live: hover marks every mention with the CSS Custom Highlight API (`::highlight(keyword)`, no DOM change) and shows the count; click steps through them |
| `pdf-thumb.ts` | Used by `previews.ts`: a same-site `.pdf` link previews its first page, drawn by pdf.js, then leafs through pages 2–3 ("p. 2 of 6"). pdf.js (~1.7 MB with its worker) is a lazy chunk imported on the first PDF hover only, and reads byte ranges, so a large portfolio costs about its first page |
| `focus.ts` | Double-click any word → every occurrence highlighted (`::highlight(find)`) with a count, `n` steps; hovering a footnote marks its marker in the text; Alt-click on an e-mail copies the address |
| `keys.ts` (also `p` to print) | `j`/`k` next/previous section, `g`/`G` top/end, `t` Contents, `?` a key card set between booktabs rules |
| `margins.ts` | Dates in an index's right-hand column become "N months ago" on hover; Contents entries get dotted leaders and the page (viewport) they fall on |

Section previews end with a backlink count ("Referenced twice on this page").
The Contents marks the current section with a hanging ◂ (kept in step by
`folio.ts`), section heads open their tracking on hover, and arriving at a
section by link draws a rule under its heading (`:target`).

Previews also cover external links (hostname and the entry's note) and
`mailto:` links. A PDF whose pages can't be drawn still previews as its entry
title and filename. Lists and the introduction "focus by subtraction": the
hovered entry or paragraph stays in ink and its siblings drop to 45% opacity.
Header links draw a 1.5px rule in under the pointer.

A "develop" animation (portrait coming up from a grey print) was tried and
removed — it looked wrong. Don't reintroduce filter fades on photographs.
Relative dates share one grid cell with the
original (`.date-orig` / `.date-ago`, `display: inline-grid`), so the column is
always as wide as the wider of the two and hover cross-fades one into the other
with nothing moving. A plain text swap rewrapped long titles and moved links out
from under the pointer (silently breaking their previews); an absolute overlay
let the longer original show at its edge.

Image motion beyond zoom/loupe: contact-sheet thumbnails scale 1.07 inside their
frames on hover, a newly chosen viewer plate settles in from 0.985, and the
homepage slideshow frames drift to 1.04 like a rostrum camera. The drift is a *transition*, held at its scale while the frame fades out; as an animation on `.is-shown` it snapped back the moment the next frame began, which read as a jolt. The viewer plate's
click now enlarges rather than advancing; ←/→ still step.

Pure-CSS hover touches on interactive pages (global.css §16.7), after the
typographic hovers on lunalgia.me: index titles glide 0.3rem right, Contents
leaders darken, and a paragraph shows its `¶N` in the margin. Page previews show
a page's own `og:image` when it isn't the default share card.

The folio's `§` is a button that drops down the page's contents (built on open,
current section marked). On interactive pages the theme toggle spreads the new
palette from the button through a clip-path view transition (`theme-radial`);
elsewhere it keeps the plain 300ms cross-fade.

**Inits must be idempotent.** `onPage` can run twice on a first load (the
microtask fallback, then `astro:page-load`). Anything that *appends* to the DOM
must clear first, or a frozen copy of whatever it built is left beneath the live
one.

**There are no entrance animations.** Rules drawing in, the title inking in
word by word with a blur, and entries fading up as they scrolled into view
(`animation-timeline: view()`) were all removed: reveal-on-scroll and blur-in
text are the stock motion of AI-generated sites, and a printed page is simply
there. Motion is kept only where it answers the reader — hover, previews, the
collage, zoom. Don't add entrance motion back.

**Copy avoids the generated-text tells too**: no three-part lists as a default
rhythm ("X, Y, and Z" leads), no templated sentences repeated across sections,
no em dashes in visible text, concrete over abstract. Check new leads and
captions against that.

**Per-page structure that the layer relies on:**

- **Homepage collage swap** (`plates.ts`): resting on a panel ~650ms glides it
  into the large square (a view transition with `view-transition-name`s set only
  for its duration, `html.collage-moving` scoping the CSS) and leafs through the
  album there. Tiles are placed by `data-slot`, not DOM order, and **keys belong
  to slots**: the album in the large square is always (a), `data-key`/
  `data-brush` swap with the slot and the caption is relabelled. The arrangement
  persists after the pointer leaves. Two traps, both fixed: the transition
  overlay steals the pointer (so a bogus `pointerleave` fires mid-glide — ignored
  while `moving`), and `:hover` is stale right after a transition (pointer
  position is tracked by hand instead). The displaced panel lands under the
  pointer and is not re-featured until the pointer leaves it and returns.
- **`/plates` is a viewer over a contact sheet** (`Plates.astro`,
  `album-viewer.ts`): one large plate at its own ratio in a fixed-height frame
  (no letterbox fill), captioned "Plate 2.3", over every photograph as small
  justified thumbnails (`.plates--sheet`, 4.6rem target row). Resting on a
  thumbnail *chooses* it — it stays when the pointer moves on; ←/→ step; a click
  on the large plate advances. Print hides the viewer and shows the sheet with
  captions.
- **`/blog`** is grouped into plain sections by publication year, each entry
  with a muted line "N min read · tags". Each tag is a `button.filter`
  (`filter.ts`): one at a time, it filters entries by `data-tags`
  (`|`-separated), folds empty year sections and shows "Essays tagged MIT, 3
  of 5. Show all" under the lead. A `Keywords:` line of every tag under the
  lead did this before and was removed as clutter. The FAQ heads the index as an
  undated entry above the years (title, description and question count from
  `faq.yaml` and `pages.yaml`); it carries no `data-tags`, so it stays put
  while a tag filters the essays.
- **Essays end with "Related essays"**: up to three sharing the most keywords,
  computed in `blog/[...slug].astro`; none listed if nothing shares a keyword.
  (A "How to cite" block was tried there and removed as unwanted; selecting a
  passage still offers Cite. `button[data-copy]` in `focus.ts` remains as a
  generic copy-to-clipboard hook.)
- **On essays the folio counts down**: "p. 2 of 6 · 3 min left", from
  `article[data-reading-minutes]` and how far through the article the reader is.
- **The footer carries a build stamp**, "Compiled 10 Dec 2026 · rev. abc1234"
  (`git rev-parse` at build, omitted without git), and a Print button (also the
  `p` key) — the print stylesheet makes that a clean PDF.
- **Reading time** is `src/lib/reading.ts` (230 wpm on prose only — code, HTML,
  maths and link targets stripped, +12s per figure/chart), shown on the writing
  index and in each essay's date line.
- **Over the date cell itself the original date stays** (it may hold an abbreviation, "USAAAO, 2026", being read); the relative date shows when the pointer is elsewhere in the row.
- **IOAA entries put the olympiad in the right-hand column** ("IOAA, Oct 2026") and the host city in the note ("…, held in Hanoi, Vietnam").
- **Relative dates follow revision**: an entry dated "Oct 2025 · rev. Mar 2026" reads "rev. 9 months ago" on hover.
- **Short sub-pages open with `InlineContents`** ("Astronomy 8 · Physics 8 · …"): `/links` and `/honors`. `links.yaml` sections take `columns: true` to set short entries two abreast (Cool people); `LinkList` sets the host right in mono where a date would stand, and a ↗ slides in after the name, outside the link so the underline stops at the name.
- **`/academics`** is one numbered section per semester, each a booktabs
  table (Code, Course, AU, Booklet) captioned with the period and the unit
  total. Booklets are PDFs the owner wrote (the whole course in one document),
  kept in `public/assets/academics/`; same-site PDFs get the PDF preview. The
  courses come from the owner's NTU notes, not from the degree audit's grades,
  which are not published. Booklet links open in a new tab. After the
  semesters, `academics.yaml`'s `sections[]` are lists of documents (booklets
  for other NTU courses, self-study such as the Schuller booklet and the
  Integration Bee workbook), rendered with `ItemList`; each note ends with
  the page count. Only documents the owner made go here, never the textbooks
  and others' notes that share the Obsidian folders.
- **The header holds five sections** (Work, Academics, Writing, Honors,
  Plates: `navLinks`). FAQ and Links are `footLinks`, set in the footer beside
  View source and Back to top: seven header links crowded the bar and wrapped
  on a phone. Add a browsed section to `navLinks`, a reference page to
  `footLinks`.
- **`/work`** opens with a "Supplementary material" run-in (the portfolio PDF,
  so it gets the PDF preview) and a Contents block with entry counts.
- **Glossary** (`components/Glossary.astro`) emits the JSON that `glossary.ts`
  reads, from `honors.yaml`'s abbreviations plus NTU. Used on the homepage,
  `/work`, `/honors` and essays.
- Table row headers (`tbody th[scope="row"]`) carry no rules of their own; the
  foot rule spans every cell.

## Trimmed for looking "vibecoded" (Dec 2026)

A friend said the site looked AI-made; an independent critique agreed the
concept was applied to every surface. Removed, and not to be reintroduced:
eyebrow labels over page titles ("Index", "Appendix A", "Essay"), the Work page's Contents block, dotted
leaders and viewport "page numbers" in Contents, the folio's "p. N of M",
the footer's "Compiled … rev." stamp and Print button, ¶ marks in the
margin, the radial theme wipe (now a plain cross-fade), the title ink-in and console report (`ink.ts`),
dimming of intro paragraphs and of the other collage panels, the nav's
sliding underline and letter-spacing hovers, and pipes between nav links.
Dates, years and counts are set in the serif with old-style tabular figures;
mono is for addresses, URLs and code only. The glossary marks only the first
mention of each abbreviation and never inside headings.

## Content

Content lives in `src/content/`, validated by Zod schemas in
`src/content.config.ts`. `src/config.ts` holds only structural config:
identity, `navLinks`, and which homepage sections are on. The homepage keeps
only the introduction, Research, Simulations, Writing (the latest essays) and
Plates (Dec 2026); education, experience, honours and projects live on their
own pages.

| Path | Shape | Feeds |
| --- | --- | --- |
| `profile/profile.yaml` | the whole front matter and §1: `title` (the document title), `name`, `affiliation`, `contacts`, `keywords`, `portrait`, `abstract`, `introduction` (§1 paragraphs), `footnotes` | Title block + §1 |
| `pages/pages.yaml` | the head of every sub-page, keyed by page: `label` (eyebrow), `title`, `lead`, `description` | `/work`, `/blog`, `/honors`, `/plates`, `/links`, `/404` |
| `research/research.yaml` | `items[]`: papers and proposals, with `kind`, `venue`, `year`, `pdf`. Keep `note` to a sentence or two | §Research + `/work` |
| `experience/experience.yaml` | `items[]`: `role`, `org`, `orgHref`, `period`, `note` | `/work` |
| `extracurriculars/extracurriculars.yaml` | same shape as `experience`: leadership and extracurriculars, as the CV lists them | `/work` (last section) |
| `simulations/simulations.yaml` | `items[]`: interactive pieces, with `still` or `clip` media | `/work` |
| `albums/*.yaml` | one album per file: `title`, `order`, `place`, `date`, `caption`, `cover?`, `photos[]` | Front-page collage + Appendix B |
| `software/software.yaml` | `items[]`: `title`, `href` (the repository), `year`, `note` | `/work`; the ones with a live version in `scripts/sims.ts` also make the homepage §Simulations |
| `honors/honors.yaml` | `featured[]` and `categories[].items[]` both hold `{title, date, note}` (the shared `honor` schema); plus `scores`, `abbreviations` | Appendix A |
| `faq/faq.yaml` | `sections[] {title, items[] {question, answer}}` | Appendix C |
| `academics/academics.yaml` | `programme`, `semesters[] {title, period, courses[] {code, title, units, booklet?, pages?}}`, `sections[] {title, items[] {title, note?, href, pages}}` | `/academics` |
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

## Performance notes

- **Research thumbnails are rendered at build time** (`src/lib/paper-thumb.ts`):
  pdf.js in Node on `@napi-rs/canvas` (pdf.js's own optional dependency, in the
  lockfile for Linux CI too), WebP via sharp, inlined as a data URL with the
  page count. Rendering them in the browser loaded pdf.js (~1.7 MB) and each
  PDF, was slow to appear, and blocked the main thread ~0.5s mid-scroll at 4×
  CPU throttle. A failed render logs `[paper-thumb]` and falls back. **CI builds on Node 22** (`deploy.yml`): pdf.js needs `Promise.withResolvers`, and on Node 20 every render failed silently into the fallback (a polyfill in `paper-thumb.ts` now covers it too). Check the deploy log for `[paper-thumb]` after changing either.
- **Previews resolve only after the pointer rests** (320ms). They used to
  start fetching (and, for a PDF, load pdf.js and draw three pages) the moment
  a pointer crossed a link.
- To profile: Chrome for Testing via playwright-core, CPU throttle 4×, scroll
  with the pointer moving, and read longtask totals and frame times. After the
  above, every page holds 60fps with no long tasks.

## Search engines

- **The GitHub Pages address is canonical everywhere**, the Vercel copy
  included (`astro.config.mjs` always sets `site` to it), so a name search
  ranks one site rather than splitting between two hosts.
- **Structured data is `src/lib/seo.ts`**, emitted by `Layout` as one JSON-LD
  `@graph` per page: the `Person` (built from `profile.yaml` and `honors.yaml`'s
  `featured`, so it can't drift from the page; `sameAs` is the contacts plus
  AO Guide and Lichess), the `WebSite`, then the page itself — `ProfilePage` on
  the homepage, `BlogPosting` on essays (`BlogLayout` passes `article` with
  dates and tags, which also become `article:*` meta), `WebPage` plus a
  `BreadcrumbList` elsewhere. `noindex` pages emit none.
- The head also carries `meta author`, a `robots` max-image-preview tag,
  `rel="me"` for every `sameAs` profile, and `og:type` `profile` on the
  homepage. The homepage `<title>` leads with the name, and `siteConfig.description`
  is a sentence that names the person, since that is what shows under the link.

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

1. `npm run dev`, then open `/og-card` (the route is dev-only and is not built
   for production).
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

`/og-card` exists only in dev, and is noindexed and filtered out of the sitemap
for safety. Pages with their own
image (essays, projects) use that instead; everything else falls back to the card.

## Conventions

- Match the existing token/class vocabulary before adding new CSS. If a value
  isn't in `global.css`, ask whether it belongs there.
- Before adding anything decorative, check it against the genre: would it appear
  in a journal article? If not, leave it out.
- Keep `npx astro check` at **0 errors**.
- `public/` holds only live assets (favicons, manifest, `assets/*.pdf`, and `google*.html`, Search Console's ownership file — **never delete it**, or the property becomes unverified). The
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
  — the same shape as `/work` and `/blog`, sharing the `honor`
  schema with `featured`. It was a set of long bulleted sentences once, each
  burying its rank mid-clause; the columns do that work now.
- **The placement lives in an honour's `title`, not in the right-hand column.**
  "International Rank 18, OPhO Open" *is* the award, so it reads as the entry's
  name; the column holds `date` — on Appendix A the awarding body and the date
  ("IISER Mohali, May 2025"), on the homepage highlights a bare year. Detail that
  won't fit — a category, a region, a round — goes in the `note`. Since the date
  prints, `title` must not repeat it.
- **Appendix A's abbreviations are explained on hover, not footnoted.** They
  were footnotes once (numbered by first mention, built by a `lib/abbr.ts` that
  is gone); now `/honors` includes `Glossary` like every other page, so each
  abbreviation gets the dotted rule and `cursor: help`, its expansion in the
  preview. `honors.yaml`'s `abbreviations` is the site's one glossary list.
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
