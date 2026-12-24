import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundTableScrolls = new WeakSet<HTMLElement>();

/**
 * Initializes `.htable-scroll` containers inside `root`: makes the scroll area
 * keyboard-focusable (`tabindex="0"`, `role="region"`, mirroring `.htable`'s
 * `aria-label` / `aria-labelledby`) whenever the table overflows horizontally
 * or vertically.
 */
export function initTable(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const area of queryAll<HTMLElement>(root, ".htable-scroll")) {
    if (boundTableScrolls.has(area)) continue;
    const table = area.querySelector<HTMLElement>(".htable");
    if (!table) continue;

    boundTableScrolls.add(area);
    disposer.add(() => boundTableScrolls.delete(area));

    const read = (): void => {
      if (area.scrollWidth > area.clientWidth || area.scrollHeight > area.clientHeight) {
        area.tabIndex = 0;
        area.setAttribute("role", "region");
        for (const name of ["aria-label", "aria-labelledby"] as const) {
          const val = table.getAttribute(name);
          if (val !== null) area.setAttribute(name, val);
          else area.removeAttribute(name);
        }
      } else {
        for (const name of ["tabindex", "role", "aria-label", "aria-labelledby"] as const) {
          area.removeAttribute(name);
        }
      }
    };

    read();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(read);
      observer.observe(area);
      observer.observe(table);
      disposer.observe(observer);
    }
  }

  return disposer.dispose;
}
