import { Disposer, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

const boundHeaders = new WeakSet<HTMLElement>();

function scrollerOf(element: HTMLElement, doc: Document): HTMLElement | null {
  const root = doc.documentElement;
  for (let node = element.parentElement; node && node !== root; node = node.parentElement) {
    if (node === doc.body && getComputedStyle(root).overflowY === "visible") break;
    if (/auto|scroll|overlay/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

function shiftOf(element: HTMLElement): number {
  const y = getComputedStyle(element).translate.split(" ")[1] ?? "0";
  return y.endsWith("%") ? (Number.parseFloat(y) / 100) * element.offsetHeight : Number.parseFloat(y) || 0;
}

/**
 * Initializes `.hheader` elements inside `root`:
 * - toggles `data-scrolled` once the scrolling container has scrolled past 0,
 * - when `data-scroll="hide"` is present, smoothly tracks scroll direction,
 *   settles cleanly via `data-settling`/`data-hidden`, reveals on `:focus-within`
 *   or open popovers/menus, and falls back to fade under `prefers-reduced-motion`.
 */
export function initHeader(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const header of queryAll<HTMLElement>(root, ".hheader")) {
    if (boundHeaders.has(header)) continue;
    boundHeaders.add(header);
    disposer.add(() => boundHeaders.delete(header));

    const scroller = scrollerOf(header, doc);
    const target: EventTarget = scroller ?? win;
    const top = (): number => (scroller ? scroller.scrollTop : win.scrollY);
    const hides = header.dataset.scroll === "hide";

    const busy = (): boolean =>
      header.matches(":focus-within") ||
      [...header.querySelectorAll<HTMLElement>(':popover-open, [aria-expanded="true"]')].some((open) =>
        typeof open.checkVisibility === "function" ? open.checkVisibility() : open.offsetParent !== null,
      );

    let last = top();
    let mark = last;
    let shift = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    disposer.add(() => clearTimeout(timer));

    const place = (y: number): void => {
      shift = y;
      header.style.translate = `0 ${y}px`;
    };

    const rest = (): void => {
      header.removeAttribute("data-settling");
      if (shift < 0 && shift > -header.offsetHeight) return;
      header.style.removeProperty("translate");
      header.toggleAttribute("data-hidden", shift < 0);
    };

    const settle = (to: number): void => {
      if (to === shift) {
        rest();
        return;
      }
      header.setAttribute("data-settling", to < 0 ? "hide" : "show");
      place(to);
    };

    const show = (): void => {
      shift = 0;
      rest();
    };

    const stopped = (): void => {
      if (!hides || prefersReducedMotion()) return;
      const height = header.offsetHeight;
      const now = top();
      if (busy()) {
        settle(0);
        return;
      }
      if (now < height) {
        settle(Math.max(shift, -now));
        return;
      }
      settle(shift > -height / 2 ? 0 : -height);
    };

    const follow = (): void => {
      const now = top();
      const delta = now - last;
      last = now;
      header.toggleAttribute("data-scrolled", now > 0);
      if (!hides || delta === 0) return;

      const height = header.offsetHeight;
      if (prefersReducedMotion()) {
        header.style.removeProperty("translate");
        header.removeAttribute("data-settling");
        shift = 0;
        if (busy() || now <= height) header.removeAttribute("data-hidden");
        else if (now > mark + 4) header.setAttribute("data-hidden", "");
        else if (now < mark - 4) header.removeAttribute("data-hidden");
        if (Math.abs(now - mark) > 4 || now <= 0) mark = now;
        return;
      }

      if (busy()) {
        show();
        return;
      }

      if (header.hasAttribute("data-settling")) {
        shift = shiftOf(header);
        header.removeAttribute("data-settling");
      } else if (header.hasAttribute("data-hidden")) {
        shift = -height;
        header.removeAttribute("data-hidden");
      }

      place(Math.min(0, Math.max(-height, shift - delta)));
      clearTimeout(timer);
      if (!("onscrollend" in win)) {
        timer = setTimeout(stopped, 150);
      }
    };

    follow();
    disposer.listen(target, "scroll", follow, { passive: true });
    disposer.listen(target, "scrollend", stopped);
    disposer.listen(header, "transitionend", (event) => {
      if (event.target === header && event.propertyName === "translate" && header.hasAttribute("data-settling")) {
        rest();
      }
    });
    disposer.listen(header, "focusin", show);
  }

  return disposer.dispose;
}
