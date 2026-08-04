# bunchofcellulose.github.io

Akshat Srivastava's personal site — [bunchofcellulose.github.io](https://bunchofcellulose.github.io)

An Astro static site, styled as an academic preprint: one serif, a monochrome
palette, numbered sections, and real paper apparatus (abstract, figures,
booktabs tables, footnotes). No component framework, no CSS framework
components.

## Commands

```bash
npm install
npm run dev        # localhost:4321
npm run build      # → ./dist/
npm run preview    # serve the production build
npx astro check    # type check; should report 0 errors
```

If the dev server serves `503`s for `node_modules/.vite/deps/*` after a
dependency change, clear the optimiser cache: `rm -rf node_modules/.vite`.
Heavy browser dependencies belong in `vite.optimizeDeps.include` — see the note
in `CLAUDE.md`.

## Layout

```
src/
├── content/     all site content (Markdown + YAML), validated by Zod
├── components/  presentational pieces
├── layouts/     page shell, essay and project layouts
├── pages/       routes
├── styles/      global.css — the entire design system
└── lib/         date formatting and page-head helpers
```

Routes: `/` (front matter), `/work`, `/blog`, `/honors`, `/plates`, `/faq`,
`/links`, plus `/rss.xml` and a generated sitemap. `/projects` redirects to
`/work`.

## Editing content

Everything lives in `src/content/` — no CMS, no admin UI. Edit the file, commit,
push.

| What | Where |
| --- | --- |
| Everything in the header and §1 — name, affiliation, contacts, portrait, abstract, introduction | `profile/profile.yaml` |
| Page titles and the intro line under each page's rule | `pages/pages.yaml` |
| Papers and proposals | `research/research.yaml` |
| Positions held | `experience/experience.yaml` |
| Simulations and animations | `simulations/simulations.yaml` |
| Projects | `projects/*.md` |
| Essays | `blog/*.md` |
| Honours, scores, abbreviations | `honors/honors.yaml` |
| Photo albums | `albums/*.yaml` |
| FAQ answers | `faq/faq.yaml` |
| Links | `links/links.yaml` |

Images go in `src/assets/<collection>/` and are referenced with a relative path
so Astro optimises them. Files in `public/` are served untouched.

The social preview card lives at `public/og.jpg`; its source is the `/og-card`
route. See "Regenerating the share card" in `CLAUDE.md` if your title or
affiliation changes.

`CLAUDE.md` documents the design system and the non-obvious conventions
(chart markup, caption placement, when to rule between list entries).

## Deployment

Pushing to `master` triggers `.github/workflows/deploy.yml`, which builds and
publishes to GitHub Pages. Nothing else to do.

## Licence

Code is under the [MIT licence](LICENSE). The written content and photographs
are not — please don't reuse those without asking.
