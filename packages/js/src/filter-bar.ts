import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundFilterBars = new WeakSet<HTMLElement>();

export interface FilterBarDetail {
  item: HTMLElement;
  value: string;
}

/**
 * Initializes `.hfilter-bar` elements inside `root`:
 * - toggles `aria-pressed` across button `.hfilter-bar-item` items,
 * - updates `aria-current="true"` on link items when `data-client` is set on the bar,
 * - dispatches `harmo:filter-bar` (`{ item, value }`) on selection.
 */
export function initFilterBar(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const bar of queryAll<HTMLElement>(root, ".hfilter-bar")) {
    if (boundFilterBars.has(bar)) continue;
    boundFilterBars.add(bar);
    disposer.add(() => boundFilterBars.delete(bar));

    const clientLinks = bar.hasAttribute("data-client");

    disposer.listen(bar, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const item = target?.closest<HTMLElement>(".hfilter-bar-item");
      if (!item || !bar.contains(item) || event.defaultPrevented) return;

      const isLink = item.localName === "a";
      if (isLink) {
        if (!clientLinks || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
          return;
        }
        event.preventDefault();
      }

      for (const each of bar.querySelectorAll<HTMLElement>(".hfilter-bar-item")) {
        if (each.localName === "a") {
          if (each === item) each.setAttribute("aria-current", "true");
          else each.removeAttribute("aria-current");
        } else {
          each.setAttribute("aria-pressed", String(each === item));
        }
      }

      const value = item.dataset.value ?? (item.textContent ?? "").trim();
      bar.dispatchEvent(new CustomEvent<FilterBarDetail>("harmo:filter-bar", { bubbles: true, detail: { item, value } }));
    });
  }

  return disposer.dispose;
}
