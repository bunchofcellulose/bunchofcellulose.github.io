import { getEntry } from "astro:content";

/**
 * The head text of every sub-page lives in `src/content/pages/pages.yaml`, so
 * the wording is editable there rather than inline in each page.
 */
export type PageKey =
  | "work"
  | "blog"
  | "honors"
  | "plates"
  | "faq"
  | "links"
  | "academics"
  | "notFound";

export interface PageHeadText {
  label?: string;
  title: string;
  lead?: string;
  description: string;
}

/**
 * Read one page's head text, substituting any `{placeholder}` in the lead —
 * the plates page counts its own photographs and albums, for instance. An
 * unknown placeholder is left as written, so the typo is visible on the page.
 */
export async function pageHead(
  key: PageKey,
  values: Record<string, string | number> = {},
): Promise<PageHeadText> {
  const entry = await getEntry("pages", "pages");
  if (!entry) throw new Error("Missing src/content/pages/pages.yaml");

  const head = entry.data[key];
  const lead = head.lead?.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );

  return { ...head, lead };
}
