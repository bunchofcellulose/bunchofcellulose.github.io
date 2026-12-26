import { defineCollection, z, type SchemaContext } from "astro:content";
import { glob } from "astro/loaders";

const GLOB = "**/*.{md,yaml}";

/** Everything in the document head and §1 Introduction: identity, author
 * block, abstract, keywords, the introduction prose and footnotes. */
const profile = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/profile" }),
  schema: ({ image }: SchemaContext) =>
    z.object({
      /** The document title — a plain declarative sentence, as a paper's is. */
      title: z.string(),
      /** Author name, set below the title rule. */
      name: z.string(),
      /** Italic affiliation lines, hung under the author. One entry per line. */
      affiliation: z.array(z.string()).default([]),
      /** Author-block contact lines: E-mail, GitHub, and so on. */
      contacts: z
        .array(
          z.object({
            label: z.string(),
            text: z.string(),
            href: z.string().optional(),
          }),
        )
        .default([]),
      /** Keywords line under the abstract. */
      keywords: z.array(z.string()).default([]),
      /** The captioned portrait in the title block. */
      portrait: image().optional(),
      portraitAlt: z.string().optional(),
      /** Abstract paragraphs. May contain inline HTML. */
      abstract: z.array(z.string()).default([]),
      /** §1 Introduction, one entry per paragraph. May contain inline HTML. */
      introduction: z.array(z.string()).default([]),
      /** Numbered notes at the foot of the page. May contain inline HTML. */
      footnotes: z.array(z.string()).default([]),
    }),
});

/**
 * The head of every sub-page — eyebrow label, heading, lead paragraph and meta
 * description — keyed by page. One file, so the wording of the whole site's
 * chrome is editable without touching a component.
 *
 * The keys are spelled out rather than taken as a record: a typo in the file
 * should fail the build, not silently render an empty head.
 */
const pageHead = z.object({
  /** Small-caps eyebrow above the title. Omit for none. */
  label: z.string().optional(),
  /** The page heading, and the browser tab title. */
  title: z.string(),
  /** The paragraph under the rule. May carry {placeholders}. */
  lead: z.string().optional(),
  /** <meta name="description">. */
  description: z.string(),
});

const pages = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/pages" }),
  schema: z.object({
    work: pageHead,
    blog: pageHead,
    honors: pageHead,
    plates: pageHead,
    faq: pageHead,
    links: pageHead,
    academics: pageHead,
    notFound: pageHead,
  }),
});

/**
 * Photograph albums, one file per album. The first four by `order` are laid out
 * as the collage on the front page; every album appears in full on /plates.
 *
 * `image` is optional throughout: a plate without one renders a placeholder, so
 * albums can be written before the photographs exist.
 */
const albums = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/albums" }),
  schema: ({ image }: SchemaContext) =>
    z.object({
      title: z.string(),
      /** Sort key. Lower comes first. */
      order: z.number().default(99),
      place: z.string().optional(),
      date: z.string().optional(),
      caption: z.string().optional(),
      /** Tile shown in the collage. Falls back to the first plate. */
      cover: image().optional(),
      /** Where a cropped cover should centre, as CSS object-position ("50% 80%"). */
      coverFocus: z.string().optional(),
      photos: z
        .array(
          z.object({
            image: image().optional(),
            caption: z.string(),
          }),
        )
        .default([]),
    }),
});

/**
 * Research papers and experimental proposals — first-class works, listed above
 * the projects on /work rather than bundled into a single project entry.
 */
const research = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/research" }),
  schema: z.object({
    items: z
      .array(
        z.object({
          title: z.string(),
          /** "Paper", "Experimental proposal", and so on. */
          kind: z.string().optional(),
          venue: z.string().optional(),
          year: z.string().optional(),
          note: z.string().optional(),
          /** Path under public/, e.g. /assets/paper.pdf */
          pdf: z.string().optional(),
          href: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

/** Positions and roles, listed on /work. Most recent first. */
const experience = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/experience" }),
  schema: z.object({
    items: z
      .array(
        z.object({
          role: z.string(),
          org: z.string(),
          orgHref: z.string().optional(),
          period: z.string().optional(),
          note: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

/** Smaller programs and simulations, each linking to its repository, on /work. */
const software = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/software" }),
  schema: z.object({
    items: z
      .array(
        z.object({
          title: z.string(),
          href: z.string(),
          year: z.string().optional(),
          note: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

/** Degrees and schools, listed first on /work: the same shape as `experience`. */
const education = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/education" }),
  schema: experience.schema,
});

/** Leadership and extracurriculars: the same shape as `experience`. */
const extracurriculars = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/extracurriculars" }),
  schema: experience.schema,
});

/**
 * Interactive simulations, animations and plots, shown as numbered figures
 * below the project list.
 *
 * `still` is an optimised image; `clip` is a raw path under public/ for
 * animated media, since Astro's image pipeline would strip the animation out of
 * a GIF. An entry with neither renders a placeholder.
 */
const simulations = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/simulations" }),
  schema: ({ image }: SchemaContext) =>
    z.object({
      items: z
        .array(
          z.object({
            title: z.string(),
            caption: z.string(),
            year: z.string().optional(),
            still: image().optional(),
            clip: z.string().optional(),
            href: z.string().optional(),
            linkLabel: z.string().optional(),
          }),
        )
        .default([]),
    }),
});

/**
 * One award, in the shape `ItemList` renders: the honour — placement included,
 * since that *is* the honour — then the year set right, and a line of detail
 * underneath. Used by both the homepage highlights and every category on
 * Appendix A, so the two cannot drift.
 *
 * `date` is a free string, not a `Date`, because it is not always a date: the
 * appendix sets the awarding body alongside it ("HBCSE, May 2026"), a run of
 * years can collapse into one entry ("IOQM, 2023-2025"), and the homepage
 * highlights print a bare year. Quote it — a bare `2026` parses as a number.
 *
 * Nothing sorts on it. Categories render in file order, which is prestige.
 */
const honor = z.object({
  title: z.string(),
  date: z.string().optional(),
  note: z.string().optional(),
});

/** Honors: homepage highlights plus the full /honors page. */
const honors = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/honors" }),
  schema: z.object({
    /** Curated highlights for the homepage index section. */
    featured: z.array(honor).default([]),
    categories: z
      .array(z.object({ title: z.string(), items: z.array(honor) }))
      .default([]),
    scores: z
      .array(
        z.object({
          exam: z.string(),
          year: z.string(),
          score: z.string(),
        }),
      )
      .default([]),
    abbreviations: z
      .array(z.object({ abbr: z.string(), full: z.string() }))
      .default([]),
  }),
});

/**
 * Appendix C — the questions that arrive by e-mail often enough to be worth
 * answering once. Same shape as the links collection: titled sections, each
 * holding its own entries.
 */
const faq = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/faq" }),
  schema: z.object({
    sections: z
      .array(
        z.object({
          title: z.string(),
          items: z.array(
            z.object({
              question: z.string(),
              /** Rendered with set:html, so it may contain links. */
              answer: z.string(),
            }),
          ),
        }),
      )
      .default([]),
  }),
});

/**
 * /academics: courses by semester. A course may carry a booklet, a PDF of my
 * own that teaches the whole course; `pages` is printed beside its link.
 */
const academics = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/academics" }),
  schema: z.object({
    programme: z.string(),
    semesters: z.array(
      z.object({
        title: z.string(),
        period: z.string(),
        courses: z.array(
          z.object({
            code: z.string(),
            title: z.string(),
            units: z.number().int().positive(),
            booklet: z.string().optional(),
            pages: z.number().int().positive().optional(),
          }),
        ),
      }),
    ),
    /** Lists of documents after the semesters: booklets, workbooks, notes. */
    sections: z
      .array(
        z.object({
          title: z.string(),
          items: z.array(
            z.object({
              title: z.string(),
              note: z.string().optional(),
              href: z.string(),
              pages: z.number().int().positive(),
            }),
          ),
        }),
      )
      .default([]),
  }),
});

/** Links: homepage summary plus the full /links page. */
const links = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/links" }),
  schema: z.object({
    sections: z
      .array(
        z.object({
          title: z.string(),
          /** Set the entries two abreast on a wide sheet (short notes only). */
          columns: z.boolean().default(false),
          items: z.array(
            z.object({
              title: z.string(),
              note: z.string().optional(),
              href: z.string(),
            }),
          ),
        }),
      )
      .default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/projects" }),
  schema: ({ image }: SchemaContext) =>
    z.object({
      title: z.string(),
      description: z.string(),
      image: image().optional(),
      /** A render of the live site, set beside the entry on /work. */
      site: image().optional(),
      startDate: z.coerce.date(),
      endDate: z.coerce.date().optional(),
      skills: z.array(z.string()),
      demoLink: z.string().url().optional(),
      sourceLink: z.string().url().optional(),
    }),
});

const blog = defineCollection({
  loader: glob({ pattern: GLOB, base: "./src/content/blog" }),
  schema: ({ image }: SchemaContext) =>
    z.object({
      title: z.string(),
      description: z.string(),
      image: image().optional(),
      publishDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).optional(),
    }),
});

export const collections = {
  profile,
  pages,
  albums,
  research,
  experience,
  education,
  software,
  extracurriculars,
  simulations,
  honors,
  faq,
  links,
  academics,
  projects,
  blog,
};
