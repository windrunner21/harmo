import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundNavMenus = new WeakSet<HTMLElement>();

/**
 * Initializes `.hnavigation-menu` widgets inside `root`:
 * - horizontal hover/click sliding panels with viewport clamping and CSS custom
 *   properties (`--hnavigation-menu-room`, `--hnavigation-menu-width`,
 *   `--hnavigation-menu-height`, `--hnavigation-menu-shift`),
 * - `data-open`, `data-moving`, `data-position`, and `inert` panel management,
 * - Escape, outside-press, focusout, and link-click closing,
 * - vertical mode link clicks closing an enclosing open popover.
 */
export function initNavigationMenu(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const nav of queryAll<HTMLElement>(root, ".hnavigation-menu")) {
    if (boundNavMenus.has(nav)) continue;
    boundNavMenus.add(nav);
    disposer.add(() => boundNavMenus.delete(nav));

    const vertical = (): boolean => nav.dataset.orientation === "vertical";
    const triggers = [...nav.querySelectorAll<HTMLButtonElement>(":scope > ul > li > .hnavigation-menu-trigger")];
    const panelOf = (trigger: HTMLElement): HTMLElement | null => {
      const id = trigger.getAttribute("aria-controls");
      return id ? doc.getElementById(id) : null;
    };
    const inactive = (trigger: HTMLButtonElement): boolean =>
      trigger.disabled || trigger.getAttribute("aria-disabled") === "true";

    let open: HTMLButtonElement | null = null;
    let pinned = false;
    const keyboardInside = (): boolean => Boolean(open?.parentElement?.querySelector(":focus-visible"));

    const place = (): void => {
      if (!open || vertical()) return;
      const rows = panelOf(open)?.querySelector<HTMLElement>(".hnavigation-menu-rows");
      if (!rows) return;
      const room = doc.documentElement.clientWidth;
      nav.style.setProperty("--hnavigation-menu-room", `${room}px`);
      nav.style.setProperty("--hnavigation-menu-width", `${rows.offsetWidth}px`);
      nav.style.setProperty("--hnavigation-menu-height", `${rows.offsetHeight}px`);
      const width = rows.offsetWidth + 18;
      const box = nav.getBoundingClientRect();
      const rtl = getComputedStyle(nav).direction === "rtl";
      const atEnd = nav.dataset.align !== "start";
      const left = rtl === atEnd ? box.left : box.right - width;
      const furthest = Math.max(room - 8 - width, 8);
      nav.style.setProperty("--hnavigation-menu-shift", `${Math.min(Math.max(left, 8), furthest) - left}px`);
    };

    const watcher = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    if (watcher) disposer.observe(watcher);
    disposer.listen(win, "resize", place);

    const show = (trigger: HTMLButtonElement, pin: boolean): void => {
      if (trigger === open) {
        pinned ||= pin;
        return;
      }
      const nextPanel = panelOf(trigger);
      if (!nextPanel) return;
      pinned = pin;
      nav.toggleAttribute("data-moving", open !== null);
      if (open) {
        open.setAttribute("aria-expanded", "false");
        const prevPanel = panelOf(open);
        if (prevPanel) prevPanel.inert = true;
      }
      open = trigger;
      trigger.setAttribute("aria-expanded", "true");
      nextPanel.inert = false;
      nav.setAttribute("data-open", "");
      if (vertical()) return;

      const index = triggers.indexOf(trigger);
      triggers.forEach((other, position) => {
        const panel = panelOf(other);
        if (!panel) return;
        if (position === index) panel.removeAttribute("data-position");
        else panel.setAttribute("data-position", position < index ? "before" : "after");
      });
      place();
      watcher?.disconnect();
      const rows = nextPanel.querySelector<HTMLElement>(".hnavigation-menu-rows");
      if (rows) watcher?.observe(rows);
    };

    const hide = (): void => {
      if (!open) return;
      open.setAttribute("aria-expanded", "false");
      const panel = panelOf(open);
      if (panel) panel.inert = true;
      open = null;
      pinned = false;
      nav.removeAttribute("data-open");
      watcher?.disconnect();
    };

    for (const item of nav.querySelectorAll<HTMLElement>(":scope > ul > li")) {
      disposer.listen(item, "pointerenter", (event) => {
        if (event.pointerType !== "mouse" || vertical() || keyboardInside()) return;
        const trigger = item.querySelector<HTMLButtonElement>(":scope > .hnavigation-menu-trigger");
        if (trigger && inactive(trigger)) return;
        if (trigger) show(trigger, false);
        else if (!pinned) hide();
      });
    }

    disposer.listen(nav, "pointerleave", (event) => {
      if (event.pointerType !== "mouse" || vertical() || pinned || keyboardInside()) return;
      hide();
    });

    disposer.listen(nav, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const trigger = target?.closest<HTMLButtonElement>(".hnavigation-menu-trigger");
      if (trigger) {
        if (inactive(trigger)) return;
        if (trigger !== open) show(trigger, true);
        else if (pinned) hide();
        else pinned = true;
        return;
      }
      if (!target?.closest("a")) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (vertical()) {
        nav.closest<HTMLElement>(":popover-open")?.hidePopover();
        return;
      }
      const returning = open;
      const inside = Boolean(open?.parentElement?.contains(doc.activeElement));
      hide();
      if (inside) returning?.focus();
    });

    disposer.listen(nav, "focusin", (event) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!vertical() && open && !open.parentElement?.contains(target)) hide();
    });

    disposer.listen(nav, "focusout", (event) => {
      const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      if (!vertical() && next && !nav.contains(next)) hide();
    });

    disposer.listen(win, "keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || !open || vertical()) return;
      const target = event.target instanceof Element ? event.target : null;
      const layer = target?.closest("dialog[open], :popover-open") ?? null;
      if (layer && !layer.contains(nav)) return;
      event.preventDefault();
      const trigger = open;
      const inside = nav.contains(doc.activeElement);
      hide();
      if (inside) trigger.focus();
    });

    disposer.listen(win, "pointerdown", (event) => {
      const target = event.target instanceof Node ? event.target : null;
      if (open && !vertical() && !nav.contains(target)) hide();
    });

    const hostPopover = nav.closest<HTMLElement>("[popover]");
    if (hostPopover) {
      disposer.listen(hostPopover, "toggle", (rawEvent) => {
        const event = rawEvent as ToggleEvent;
        if (event.newState === "closed") hide();
      });
    }
  }

  return disposer.dispose;
}
