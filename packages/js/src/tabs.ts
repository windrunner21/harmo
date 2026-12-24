import { canFineHover, Disposer, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

const boundTabs = new WeakSet<HTMLElement>();

interface TabIndicatorEntry {
  root: HTMLElement;
  read: () => () => void;
  jump: () => void;
  reveal: () => void;
}

/**
 * Initializes `.htabs` inside `root` (both `<nav class="htabs">` link strips
 * and `role="tablist"` panel tabs). Dispatches `harmo:tab` when selection changes.
 */
export function initTabs(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const indicators: TabIndicatorEntry[] = [];

  const resizeObserver =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          const resized = new Set(
            entries
              .map(({ target }) => (target instanceof Element ? target.closest<HTMLElement>(".htabs") : null))
              .filter((el): el is HTMLElement => el !== null),
          );
          for (const tabs of indicators) tabs.jump();
          for (const place of indicators.map((tabs) => tabs.read())) place();
          for (const tabs of indicators) {
            if (resized.has(tabs.root)) tabs.reveal();
          }
        })
      : null;
  if (resizeObserver) disposer.observe(resizeObserver);

  for (const tabs of queryAll<HTMLElement>(root, ".htabs:not([data-no-script])")) {
    if (boundTabs.has(tabs)) continue;
    const list = tabs.querySelector<HTMLElement>(':scope > :is(ul, [role="tablist"])');
    const highlight = tabs.querySelector<HTMLElement>(".htabs-highlight");
    const indicator = tabs.querySelector<HTMLElement>(".htabs-indicator");
    if (!list) continue;

    boundTabs.add(tabs);
    disposer.add(() => boundTabs.delete(tabs));

    const isTablist = list.getAttribute("role") === "tablist";
    const clientLinks = tabs.hasAttribute("data-client");
    const items = (): HTMLElement[] =>
      [...list.querySelectorAll<HTMLElement>(isTablist ? ':scope > [role="tab"]' : ":scope > li > a")];
    const current = (): HTMLElement | null =>
      list.querySelector<HTMLElement>('[aria-current="page"], a[aria-current="true"], [aria-selected="true"]');
    let hovered: HTMLElement | null = null;
    let instant = false;

    const measure = (item: HTMLElement): { x: string; width: string } => {
      const box = item.getBoundingClientRect();
      const listBox = list.getBoundingClientRect();
      return { x: `${box.left - listBox.left}px`, width: `${box.width}px` };
    };

    const reveal = (item: HTMLElement, atOnce: boolean): void => {
      const box = item.getBoundingClientRect();
      const strip = tabs.getBoundingClientRect();
      tabs.scrollBy?.({
        left: box.left + box.width / 2 - (strip.left + strip.width / 2),
        behavior: atOnce || prefersReducedMotion() ? "instant" : "smooth",
      });
    };

    disposer.listen(tabs, "keydown", () => {
      instant = true;
    }, true);
    disposer.listen(tabs, "pointerdown", () => {
      instant = false;
    }, true);

    const readIndicator = (): (() => void) => {
      const item = current();
      const box = item ? measure(item) : null;
      const listWidth = list.getBoundingClientRect().width;
      const jump = instant;
      instant = false;
      return () => {
        tabs.style.setProperty("--htabs-list-width", `${listWidth}px`);
        if (jump && indicator) indicator.style.transition = "none";
        if (box) tabs.style.setProperty("--htabs-indicator-x", box.x);
        tabs.style.setProperty("--htabs-indicator-width", box ? box.width : "0px");
        if (jump && indicator) {
          indicator.getBoundingClientRect();
          indicator.style.transition = "";
        }
        highlight?.toggleAttribute("data-on-current", Boolean(item) && hovered === item);
      };
    };
    const placeIndicator = (): void => readIndicator()();

    indicators.push({
      root: tabs,
      read: readIndicator,
      jump: () => {
        instant = true;
      },
      reveal: () => {
        const item = current();
        if (item) reveal(item, true);
      },
    });

    const usable = (tab: HTMLElement): boolean =>
      !(tab as HTMLButtonElement).disabled && !tab.hidden && tab.getAttribute("aria-disabled") !== "true";

    const keepOneFocusable = (): void => {
      const all = items();
      const shown = all.filter(usable);
      const selected = all.find((tab) => tab.getAttribute("aria-selected") === "true");
      const focusable = shown.length === 0 || (selected && shown.includes(selected)) ? selected : shown[0];
      for (const tab of all) tab.tabIndex = tab === focusable ? 0 : -1;
    };

    const choose = (item: HTMLElement): void => {
      let activePanel: HTMLElement | null = null;
      if (isTablist) {
        for (const tab of items()) {
          const selected = tab === item;
          tab.setAttribute("aria-selected", String(selected));
          const panelId = tab.getAttribute("aria-controls");
          const panel = panelId ? doc.getElementById(panelId) : null;
          if (panel) {
            panel.hidden = !selected;
            if (selected) activePanel = panel;
          }
        }
        keepOneFocusable();
      } else {
        current()?.removeAttribute("aria-current");
        item.setAttribute("aria-current", "page");
      }
      reveal(item, instant);
      placeIndicator();
      tabs.dispatchEvent(new CustomEvent("harmo:tab", { bubbles: true, detail: { tab: item, panel: activePanel } }));
    };

    disposer.listen(list, "pointerover", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const item = target?.closest<HTMLElement>('a, [role="tab"]');
      if (!item || !canFineHover()) return;
      if (item.matches(':disabled, [aria-disabled="true"]')) {
        tabs.style.setProperty("--htabs-highlight-opacity", "0");
        hovered = null;
        return;
      }
      const { x, width } = measure(item);
      if (!hovered && highlight) highlight.style.transition = "none";
      tabs.style.setProperty("--htabs-highlight-x", x);
      tabs.style.setProperty("--htabs-highlight-width", width);
      if (!hovered && highlight) {
        highlight.getBoundingClientRect();
        highlight.style.transition = "";
      }
      tabs.style.setProperty("--htabs-highlight-opacity", "1");
      hovered = item;
      highlight?.toggleAttribute("data-on-current", item === current());
    });

    disposer.listen(list, "pointerleave", () => {
      tabs.style.setProperty("--htabs-highlight-opacity", "0");
      hovered = null;
    });

    const hoverObserver = new MutationObserver(() => {
      if (!hovered) return;
      if (!(hovered.matches(':disabled, [aria-disabled="true"]') || hovered.closest("[hidden]"))) return;
      tabs.style.setProperty("--htabs-highlight-opacity", "0");
      hovered = null;
    });
    hoverObserver.observe(list, {
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "hidden"],
    });
    disposer.observe(hoverObserver);

    disposer.listen(list, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const item = target?.closest<HTMLElement>('a, [role="tab"]');
      if (!item || event.defaultPrevented) return;
      const handleLink =
        !isTablist &&
        (clientLinks || item.getAttribute("href")?.startsWith("#")) &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0);
      if (isTablist || handleLink) {
        event.preventDefault();
      }
      if (item.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        return;
      }
      if (isTablist || handleLink) {
        choose(item);
      }
    });

    if (isTablist) {
      disposer.listen(list, "keydown", (event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (event.defaultPrevented || (!step && event.key !== "Home" && event.key !== "End")) return;
        const all = items().filter(usable);
        const activeEl = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
        const index = activeEl ? all.indexOf(activeEl) : -1;
        if (index < 0) return;
        let next: HTMLElement | undefined;
        if (event.key === "Home") next = all[0];
        else if (event.key === "End") next = all.at(-1);
        else {
          const rtl = getComputedStyle(list).direction === "rtl";
          next = all[(index + (rtl ? -step : step) + all.length) % all.length];
        }
        if (!next) return;
        event.preventDefault();
        next.focus();
        choose(next);
      });

      keepOneFocusable();
      const focusObserver = new MutationObserver(keepOneFocusable);
      focusObserver.observe(list, {
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "disabled", "aria-disabled", "aria-selected"],
      });
      disposer.observe(focusObserver);
    }

    const active = current();
    if (active) reveal(active, true);
    placeIndicator();
    tabs.setAttribute("data-ready", "");
    resizeObserver?.observe(tabs, { box: "border-box" });
    for (const item of items()) resizeObserver?.observe(item, { box: "border-box" });
  }

  return disposer.dispose;
}
