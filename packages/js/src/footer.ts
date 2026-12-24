import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundFooters = new WeakSet<HTMLElement>();

/**
 * Initializes `.hfooter` elements inside `root`: reads `--hfooter-layout`
 * (`"wide"` vs `"folded"`) computed by CSS container queries, keeps
 * `.hfooter-group` `<details>` open with non-focusable summaries in wide layout,
 * and allows accordion folding in narrow layout.
 */
export function initFooter(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const footer of queryAll<HTMLElement>(root, ".hfooter")) {
    if (boundFooters.has(footer)) continue;
    const nav = footer.querySelector<HTMLElement>(":scope > .hfooter-main > .hfooter-groups");
    if (!nav) continue;

    boundFooters.add(footer);
    disposer.add(() => boundFooters.delete(footer));

    let layout: "wide" | "folded" | undefined;

    const apply = (group: HTMLDetailsElement): void => {
      const wide = layout === "wide";
      group.open = wide;
      const summary = group.querySelector<HTMLElement>(":scope > .hfooter-summary");
      if (wide) summary?.setAttribute("tabindex", "-1");
      else summary?.removeAttribute("tabindex");
    };

    const fit = (): void => {
      const now = getComputedStyle(nav).getPropertyValue("--hfooter-layout").trim();
      if ((now !== "wide" && now !== "folded") || now === layout) return;
      layout = now;
      for (const group of nav.querySelectorAll<HTMLDetailsElement>(":scope > .hfooter-group")) {
        apply(group);
      }
    };

    fit();
    if (typeof ResizeObserver === "function") {
      const resizeObserver = new ResizeObserver(fit);
      resizeObserver.observe(footer);
      disposer.observe(resizeObserver);
    }

    const mutObserver = new MutationObserver((changes) => {
      if (!layout) return;
      for (const change of changes) {
        for (const node of change.addedNodes) {
          if (node instanceof HTMLDetailsElement && node.matches(".hfooter-group")) {
            apply(node);
          }
        }
      }
    });
    mutObserver.observe(nav, { childList: true });
    disposer.observe(mutObserver);

    disposer.listen(footer, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (layout === "wide" && target?.closest(".hfooter-summary")) {
        event.preventDefault();
      }
    });
  }

  return disposer.dispose;
}
