/** Shared date/period formatting. */

const MONTH_YEAR: Intl.DateTimeFormatOptions = {
  month: "short",
  year: "numeric",
};

const FULL_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

export function monthYear(date: Date): string {
  return date.toLocaleDateString("en-GB", MONTH_YEAR);
}

export function fullDate(date: Date): string {
  return date.toLocaleDateString("en-GB", FULL_DATE);
}

/** "May 2025 – Nov 2025", or "Apr 2025 – present" when open-ended. */
export function period(start: Date, end?: Date): string {
  const from = monthYear(start);
  if (!end) return `${from} – present`;
  const to = monthYear(end);
  return from === to ? from : `${from} – ${to}`;
}

/**
 * "Oct 2025 · rev. Mar 2026" for an essay revised after publication, and plain
 * "Oct 2025" otherwise. The writing index is ordered by revision date, so
 * without the second half the order looks wrong on a post whose revision is
 * months newer than its publication.
 */
export function publishedAndRevised(publish: Date, updated?: Date): string {
  const published = monthYear(publish);
  if (!updated) return published;

  const revised = monthYear(updated);
  return revised === published ? published : `${published} · rev. ${revised}`;
}

/** Machine-readable date for <time datetime>. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
