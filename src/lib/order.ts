/**
 * Ordering for the indexes. Kept here, not inline in each page, so the homepage
 * previews, `/work`, `/blog` and the feed cannot drift apart.
 */

/** Still running, so it sorts after anything with a real end date. */
const ONGOING = Number.POSITIVE_INFINITY;

interface Entry<T> {
  data: T;
}

type Project = Entry<{ title: string; startDate: Date; endDate?: Date }>;

type Post = Entry<{ title: string; publishDate: Date; updatedDate?: Date }>;

/**
 * Projects, most recent first: by end date, with anything still running treated
 * as ending later than everything finished. Two entries that ended in the same
 * week are separated by the later start date — the newer piece of work goes
 * above — and the title breaks a remaining tie so the order never depends on
 * the order the loader happened to read the files in.
 */
export function byProjectRecency(a: Project, b: Project): number {
  const ended = (entry: Project) => entry.data.endDate?.valueOf() ?? ONGOING;

  return (
    ended(b) - ended(a) ||
    b.data.startDate.valueOf() - a.data.startDate.valueOf() ||
    a.data.title.localeCompare(b.data.title)
  );
}

/**
 * Essays, most recent first: by last revision, falling back to publication for
 * anything never revised, then by publication date, then by title. An essay
 * substantially rewritten this month belongs at the top of the index even if it
 * first went up last year — which is why the listing prints the revision date
 * alongside the publication date (see `publishedAndRevised`).
 */
export function byPostRecency(a: Post, b: Post): number {
  const revised = (entry: Post) =>
    (entry.data.updatedDate ?? entry.data.publishDate).valueOf();

  return (
    revised(b) - revised(a) ||
    b.data.publishDate.valueOf() - a.data.publishDate.valueOf() ||
    a.data.title.localeCompare(b.data.title)
  );
}
