import { Disposer, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

const boundTocs = new WeakSet<HTMLElement>();

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

function scrollerOf(node: HTMLElement, doc: Document): HTMLElement | null {
  const root = doc.documentElement;
  for (let parent = node.parentElement; parent && parent !== root; parent = parent.parentElement) {
    if (parent === doc.body && getComputedStyle(root).overflowY === "visible") return null;
    const { overflowY } = getComputedStyle(parent);
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return null;
}

function decodeHash(hash: string): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function inPageOrder(a: HTMLElement, b: HTMLElement): number {
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function scrollsByKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || !SCROLL_KEYS.has(event.key)) return false;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return false;
  return !(event.key === " " && target?.closest("button, summary, [role='button']"));
}

function viewportRect(doc: Document): { left: number; top: number; right: number; bottom: number } {
  const root = doc.documentElement;
  const probe = doc.createElement("div");
  probe.style.cssText = "position: fixed; inset: 0; margin: 0; visibility: hidden; pointer-events: none";
  root.append(probe);
  const box = probe.getBoundingClientRect();
  probe.remove();
  const fills = Math.abs(box.width - root.clientWidth) < 1 && Math.abs(box.height - root.clientHeight) < 1;
  return fills ? box : { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
}

function isOnScrollbar(doc: Document, event: PointerEvent): boolean {
  const root = doc.documentElement;
  const { clientX: x, clientY: y } = event;
  const shown = viewportRect(doc);
  if (x < shown.left || y < shown.top || x >= shown.right || y >= shown.bottom) return true;
  const target = event.target;
  if (!(target instanceof Element) || target === root) return false;
  if (target.clientWidth === 0 && target.clientHeight === 0) return false;
  const box = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  const inBorder =
    x >= box.left + Number.parseFloat(style.borderLeftWidth) &&
    x < box.right - Number.parseFloat(style.borderRightWidth) &&
    y >= box.top + Number.parseFloat(style.borderTopWidth) &&
    y < box.bottom - Number.parseFloat(style.borderBottomWidth);
  const left = box.left + target.clientLeft;
  const top = box.top + target.clientTop;
  const inContent = x >= left && x < left + target.clientWidth && y >= top && y < top + target.clientHeight;
  return inBorder && !inContent;
}

function scrollToHeading(heading: HTMLElement, scroller: HTMLElement): void {
  const top = scroller.getBoundingClientRect().top + scroller.clientTop;
  const margin = Number.parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
  const padding = Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
  scroller.scrollBy({
    top: heading.getBoundingClientRect().top - top - margin - padding,
    behavior: prefersReducedMotion() ? "instant" : "smooth",
  });
  if (!heading.hasAttribute("tabindex") && heading.tabIndex < 0) {
    heading.setAttribute("tabindex", "-1");
    heading.addEventListener("blur", () => heading.removeAttribute("tabindex"), { once: true });
  }
  heading.focus({ preventScroll: true });
}

/**
 * Initializes `.htable-of-contents` elements inside `root`:
 * - tracks the active section heading on scroll (`aria-current="location"`),
 * - slides `.htable-of-contents-marker` via `--htable-of-contents-marker-y` and
 *   `--htable-of-contents-marker-size` (`data-ready`),
 * - honors `data-offset` for sticky header clearance,
 * - pins clicked links until the user scrolls manually.
 */
export function initTableOfContents(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const toc of queryAll<HTMLElement>(root, ".htable-of-contents")) {
    if (boundTocs.has(toc)) continue;
    boundTocs.add(toc);
    disposer.add(() => boundTocs.delete(toc));

    const links = [...toc.querySelectorAll<HTMLAnchorElement>(".htable-of-contents-link")];
    const line = toc.querySelector<HTMLElement>(".htable-of-contents-marker");
    const list = toc.querySelector<HTMLElement>(".htable-of-contents-list");

    const place = (): void => {
      if (!line) return;
      const link = toc.querySelector<HTMLElement>('.htable-of-contents-link[aria-current]:not([aria-current="false"])');
      toc.style.setProperty("--htable-of-contents-marker-y", `${link?.offsetTop ?? 0}px`);
      toc.style.setProperty("--htable-of-contents-marker-size", String(link?.offsetHeight ?? 0));
      if (!link || toc.hasAttribute("data-ready")) return;
      line.getBoundingClientRect();
      toc.setAttribute("data-ready", "");
    };

    const idOf = (link: HTMLAnchorElement): string => decodeHash(link.hash);
    const ids = links.map(idOf);
    const headings = (): HTMLElement[] =>
      ids
        .map((id) => (id ? doc.getElementById(id) : null))
        .filter((el): el is HTMLElement => el !== null)
        .sort(inPageOrder);

    let pinned: string | null = null;
    let marked: string | null = null;

    const mark = (id: string | null): void => {
      if (id === marked) return;
      marked = id;
      for (const link of links) {
        if (id && idOf(link) === id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      place();
      const link = toc.querySelector<HTMLElement>('.htable-of-contents-link[aria-current]:not([aria-current="false"])');
      if (!link || toc.scrollHeight <= toc.clientHeight) return;
      const outer = toc.getBoundingClientRect();
      const inner = link.getBoundingClientRect();
      if (inner.top < outer.top) toc.scrollTop -= outer.top - inner.top;
      else if (inner.bottom > outer.bottom) toc.scrollTop += inner.bottom - outer.bottom;
    };

    const currentId = (): string | null => {
      const found = headings();
      if (found.length === 0) return null;
      const scroller = scrollerOf(found[0]!, doc);
      const box = scroller ?? doc.documentElement;
      if (box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 1) {
        return found.at(-1)?.id ?? null;
      }
      const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0;
      const lineY = top + (Number(toc.dataset.offset) || 0) + 8;
      let current = found[0]!.id;
      for (const heading of found) {
        if (heading.getBoundingClientRect().top <= lineY) current = heading.id;
      }
      return current;
    };

    let frame = 0;
    disposer.add(() => cancelAnimationFrame(frame));
    const update = (): void => {
      frame = 0;
      if (!pinned) mark(currentId());
    };
    const schedule = (): void => {
      frame ||= requestAnimationFrame(update);
    };

    const followHash = (): void => {
      const id = decodeHash(win.location.hash);
      if (!id || !ids.includes(id)) {
        pinned = null;
        schedule();
        return;
      }
      pinned = id;
      mark(id);
    };

    for (const link of links) {
      disposer.listen(link, "click", (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        const id = idOf(link);
        const heading = id ? doc.getElementById(id) : null;
        const scroller = heading ? scrollerOf(heading, doc) : null;
        if (heading && scroller) {
          event.preventDefault();
          scrollToHeading(heading, scroller);
          if (decodeHash(win.location.hash) !== id) {
            win.history.pushState(null, "", link.hash);
          }
        }
        pinned = id;
        mark(pinned);
      });
    }

    if (typeof ResizeObserver === "function") {
      if (list) {
        const sized = new ResizeObserver(place);
        sized.observe(list);
        for (const link of links) sized.observe(link);
        disposer.observe(sized);
      }
      const observer = new ResizeObserver(schedule);
      if (doc.body) observer.observe(doc.body);
      for (const parent of new Set(headings().map((h) => h.parentElement).filter((p): p is HTMLElement => p !== null))) {
        observer.observe(parent);
      }
      disposer.observe(observer);
    }

    disposer.listen(win, "scroll", schedule, { capture: true, passive: true });
    disposer.listen(win, "resize", schedule);
    disposer.listen(win, "hashchange", followHash);
    for (const type of ["wheel", "touchmove"] as const) {
      disposer.listen(
        win,
        type,
        () => {
          pinned = null;
        },
        { passive: true },
      );
    }
    disposer.listen(win, "keydown", (event) => {
      if (scrollsByKey(event)) pinned = null;
    });
    disposer.listen(
      win,
      "pointerdown",
      (event) => {
        if (pinned && isOnScrollbar(doc, event)) pinned = null;
      },
      { capture: true, passive: true },
    );

    const initialHash = decodeHash(win.location.hash);
    if (initialHash && ids.includes(initialHash)) followHash();
    else update();
  }

  return disposer.dispose;
}
