/**
 * Abbreviation footnotes for Appendix A.
 *
 * The abbreviations used to sit in a table at the foot of the page, which left
 * the reader to scan for "OCSC" themselves. They are footnotes instead: the
 * first mention of each abbreviation in the listings carries a superscript
 * reference, and the note at the foot of the page expands it and links back.
 *
 * Numbering therefore cannot come from the YAML — a footnote's number is its
 * position in the reading order, so it is assigned here, as the page is marked
 * up. Call `mark` on every string in the order it is read (title, then the date
 * column, then the note), then `notes()` once at the end.
 */

import { escapeHtml } from "./html";

export interface Abbreviation {
  abbr: string;
  full: string;
}

/**
 * Matched on a word boundary, so "NAC" cannot fire inside a longer word, and
 * escaped, so an abbreviation is never read as a pattern.
 */
function occurrence(abbr: string): RegExp {
  return new RegExp(`\\b${abbr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
}

export function abbreviationFootnotes(abbreviations: Abbreviation[]) {
  /** Longest first, so "ISI LIMIT" claims the text before a bare "ISI" could. */
  const candidates = [...abbreviations].sort(
    (a, b) => b.abbr.length - a.abbr.length,
  );

  const numbered = new Map<string, number>();
  const order: Abbreviation[] = [];

  /**
   * Escapes `text` and returns it with a reference marker after the first
   * mention of any abbreviation not yet numbered. Text with no first mention
   * comes back escaped and otherwise untouched.
   */
  function mark(text: string): string;
  function mark(text: string | undefined): string | undefined;
  function mark(text: string | undefined): string | undefined {
    if (!text) return text;

    const hits: { entry: Abbreviation; at: number }[] = [];
    for (const entry of candidates) {
      if (numbered.has(entry.abbr)) continue;
      const at = text.search(occurrence(entry.abbr));
      if (at !== -1) hits.push({ entry, at });
    }

    if (hits.length === 0) return escapeHtml(text);

    // Earliest mention first; a tie goes to the longer abbreviation, whose
    // match then swallows the shorter one via the `at < taken` guard below.
    hits.sort(
      (a, b) => a.at - b.at || b.entry.abbr.length - a.entry.abbr.length,
    );

    let out = "";
    let taken = 0;
    for (const { entry, at } of hits) {
      if (at < taken) continue;

      const end = at + entry.abbr.length;
      const n = numbered.size + 1;
      numbered.set(entry.abbr, n);
      order.push(entry);

      out += escapeHtml(text.slice(taken, end));
      out += `<sup><a id="fnref-${n}" href="#fn-${n}" class="fnref">${n}</a></sup>`;
      taken = end;
    }

    return out + escapeHtml(text.slice(taken));
  }

  /**
   * The notes, in reference order, ready for `Notes`. No dash between the
   * abbreviation and its expansion: `.notes__abbr` sets the two in different
   * faces at different contrast, which separates them without punctuation.
   */
  function notes(): string[] {
    return order.map(
      (entry) =>
        `<span class="notes__abbr">${escapeHtml(entry.abbr)}</span> ${escapeHtml(entry.full)}`,
    );
  }

  /**
   * Abbreviations nothing referenced. A footnote with no reference is a defect,
   * not a stylistic choice, so the caller fails the build on these rather than
   * quietly printing a note that cannot be reached.
   */
  function unreferenced(): string[] {
    return abbreviations
      .filter((entry) => !numbered.has(entry.abbr))
      .map((entry) => entry.abbr);
  }

  return { mark, notes, unreferenced };
}
