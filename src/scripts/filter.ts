/**
 * Keywords that filter an index (the writing index, the links page).
 *
 * Inside `[data-filter-scope]`, each `button[data-filter]` is a keyword and
 * each `[data-tags]` an entry carrying `|`-separated keywords. Pressing a
 * keyword keeps only the entries that carry it, folds away any section left
 * empty, and says "2 of 5" beside the keywords; pressing it again, or Escape,
 * shows everything. One keyword at a time, as a reader follows one thread.
 */
import { onPage } from "./lifecycle";

onPage((signal) => {
  for (const scope of document.querySelectorAll<HTMLElement>("[data-filter-scope]")) {
    const buttons = [...scope.querySelectorAll<HTMLButtonElement>("button[data-filter]")];
    const items = [...scope.querySelectorAll<HTMLElement>("[data-tags]")];
    const count = scope.querySelector<HTMLElement>("[data-filter-count]");
    if (!buttons.length || !items.length) continue;

    let active: string | null = null;

    const apply = () => {
      let shown = 0;
      for (const item of items) {
        const tags = (item.dataset.tags ?? "").split("|");
        const keep = !active || tags.includes(active);
        item.hidden = !keep;
        if (keep) shown++;
      }
      // A section whose every entry is filtered out folds away with them.
      scope.querySelectorAll<HTMLElement>(".section").forEach((section) => {
        const own = section.querySelectorAll("[data-tags]");
        if (own.length) section.hidden = [...own].every((el) => (el as HTMLElement).hidden);
      });
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === active)));
      if (count) count.textContent = active ? ` — ${shown} of ${items.length}` : "";
    };

    buttons.forEach((b) =>
      b.addEventListener(
        "click",
        () => {
          active = active === b.dataset.filter ? null : b.dataset.filter!;
          apply();
        },
        { signal },
      ),
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && active) {
          active = null;
          apply();
        }
      },
      { signal },
    );
    signal.addEventListener("abort", () => {
      active = null;
      apply();
    });
  }
});
