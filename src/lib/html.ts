/**
 * Escaping for the few places that build HTML strings rather than letting Astro
 * interpolate them — `ItemList` when it is handed markup, and the abbreviation
 * footnotes that put markers *inside* a run of content text.
 */

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
}
