/**
 * Expected reading time for an essay, from its Markdown source.
 *
 * Counts words in the prose only: code blocks, HTML tags (chart divs carry
 * long JSON), maths, link targets and Markdown punctuation are stripped first,
 * or a chart's config would add minutes to an essay. Figures and charts each
 * add a few seconds of looking. 230 words a minute is a common figure for
 * attentive reading of non-fiction on screen.
 */
const WPM = 230;
const SECONDS_PER_FIGURE = 12;

export function readingMinutes(markdown: string): number {
  const figures = (markdown.match(/!\[|<img\b|<figure\b|data-chart=/g) ?? []).length;
  const prose = markdown
    .replace(/^---[\s\S]*?---/, "") // front matter, if present
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]+/g, " ");
  const words = prose.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return Math.max(1, Math.round(words / WPM + (figures * SECONDS_PER_FIGURE) / 60));
}

export function readingTime(markdown: string): string {
  return `${readingMinutes(markdown)} min read`;
}
