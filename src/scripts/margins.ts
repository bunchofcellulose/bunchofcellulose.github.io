/**
 * Small marginal answers.
 *
 * Dates. A date in an index's right-hand column turns, under the pointer, into
 * how long ago it was — "Oct 2026" becomes "2 months ago" — and back again.
 *
 * (Contents entries used to get dotted leaders and the "page" they fell on,
 * counted in viewports; removed as decoration posing as information.)
 */
import { onPage } from "./lifecycle";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function parse(text: string): Date | null {
  const m = text.toLowerCase().match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\b/);
  if (m) return new Date(Number(m[2]), MONTHS.indexOf(m[1]), 15);
  const y = text.match(/\b(19|20)\d{2}\b/);
  return y ? new Date(Number(y[0]), 6, 1) : null;
}

function ago(date: Date): string {
  const now = new Date();
  let months = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
  if (months < 0) return "upcoming";
  if (months === 0) return "this month";
  const years = Math.floor(months / 12);
  months %= 12;
  const parts = [];
  if (years) parts.push(`${years} year${years > 1 ? "s" : ""}`);
  if (months) parts.push(`${months} month${months > 1 ? "s" : ""}`);
  return `${parts.join(", ")} ago`;
}

onPage((signal) => {
  for (const el of document.querySelectorAll<HTMLElement>("main .item__meta, main .worklist__year, main .posts__period")) {
    el.querySelector(".date-ago")?.remove();
    // An entry revised since it appeared ("Oct 2025 · rev. Mar 2026") is
    // dated from its last revision; otherwise from the first date it gives.
    const text = el.textContent ?? "";
    const revised = text.match(/rev\.\s*(.+)$/);
    const date = parse(revised ? revised[1] : text);
    if (!date) continue;
    const relative = revised ? `rev. ${ago(date)}` : ago(date);
    // The two dates share one grid cell, so the column is always as wide as
    // the wider of them: on hover one *replaces* the other and nothing moves.
    // (A swap of text rewrapped long titles and pushed a PDF link out from
    // under the pointer; an overlay let the longer original show at its edge.)
    let original = el.querySelector<HTMLElement>(":scope > .date-orig");
    if (!original) {
      original = document.createElement("span");
      original.className = "date-orig";
      original.append(...el.childNodes);
      el.append(original);
    }
    const ago_ = document.createElement("span");
    ago_.className = "date-ago";
    ago_.setAttribute("aria-hidden", "true");
    ago_.textContent = relative;
    el.append(ago_);
    el.classList.add("is-dated");
    const show = () => el.classList.add("is-relative");
    const hide = () => el.classList.remove("is-relative");
    const row = el.closest("li") ?? el;
    // Over the date cell itself the original stays: it may hold an
    // abbreviation ("USAAAO, 2026") whose expansion is being read. Decided
    // afresh on every movement, from where the pointer actually is, so the
    // order enter/leave events arrive in can never leave the wrong one up.
    const update = (e: PointerEvent) =>
      el.contains(e.target as Node) ? hide() : show();
    row.addEventListener("pointerover", update, { signal });
    row.addEventListener("pointermove", update, { passive: true, signal });
    row.addEventListener("pointerleave", hide, { signal });
    signal.addEventListener("abort", () => (hide(), ago_.remove()));
  }
});
