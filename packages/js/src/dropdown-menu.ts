import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundMenus = new WeakSet<HTMLElement>();

/**
 * Initializes `.hdropdown-menu[popover]` inside `root`:
 * keyboard navigation, submenus with hover intent, type-ahead, scroll arrows,
 * and closing on item activation.
 */
export function initDropdownMenu(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  const menuOf = (element: Element | null): HTMLElement | null => element?.closest<HTMLElement>(".hdropdown-menu") ?? null;
  const itemsOf = (menu: HTMLElement): HTMLElement[] =>
    [...menu.querySelectorAll<HTMLElement>(".hdropdown-menu-item")].filter(
      (item) => menuOf(item) === menu && !item.matches(":disabled") && !item.closest("[hidden]"),
    );
  const rootOf = (menu: HTMLElement): HTMLElement => {
    let current = menu;
    for (let outer = menuOf(menu.parentElement); outer; outer = menuOf(outer.parentElement)) current = outer;
    return current;
  };
  const triggerOf = (menu: HTMLElement): HTMLElement | null =>
    menu.id
      ? [...doc.querySelectorAll<HTMLElement>(`[popovertarget="${CSS.escape(menu.id)}"]`)].find(
          (element) => !menu.contains(element),
        ) ?? null
      : null;
  const subOf = (item: HTMLElement): HTMLElement | null => {
    if (item.getAttribute("aria-haspopup") !== "menu") return null;
    const id = item.getAttribute("popovertarget");
    return id ? doc.getElementById(id) : null;
  };
  const openSubOf = (menu: HTMLElement): HTMLElement | null =>
    [...menu.querySelectorAll<HTMLElement>(".hdropdown-menu:popover-open")].find(
      (inner) => menuOf(inner.parentElement) === menu,
    ) ?? null;

  const focusItem = (item: HTMLElement): void => {
    item.focus({ preventScroll: true });
    const menu = menuOf(item);
    if (!menu) return;
    const room = Number.parseFloat(getComputedStyle(menu).scrollPaddingBlockStart) || 0;
    const top = item.offsetTop - room;
    const bottom = item.offsetTop + item.offsetHeight + room;
    if (top < menu.scrollTop) menu.scrollTop = top;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  };
  const forward = (element: HTMLElement, key: string): boolean =>
    key === (getComputedStyle(element).direction === "rtl" ? "ArrowLeft" : "ArrowRight");

  for (const menu of queryAll<HTMLElement>(root, ".hdropdown-menu[popover]")) {
    if (boundMenus.has(menu)) continue;
    const trigger = triggerOf(menu);
    if (!trigger) continue;

    boundMenus.add(menu);
    disposer.add(() => boundMenus.delete(menu));

    const sub = menuOf(menu.parentElement) !== null;
    const rest: "none" | "menu" = sub ? "none" : "menu";

    const focusTo = (to: "none" | "menu" | "first" | "last"): void => {
      if (to === "none") return;
      const all = itemsOf(menu);
      const target = to === "first" ? all[0] : to === "last" ? all.at(-1) : undefined;
      if (target) focusItem(target);
      else menu.focus();
    };

    let focusOnOpen: "none" | "menu" | "first" | "last" = rest;
    let fromKeys = false;
    let subTimer: ReturnType<typeof setTimeout> | undefined;
    const cancelSub = (): void => {
      clearTimeout(subTimer);
      subTimer = undefined;
    };
    disposer.add(cancelSub);

    disposer.listen(trigger, "click", (event) => {
      if (!fromKeys) focusOnOpen = event.detail === 0 ? "first" : rest;
      fromKeys = false;
      if (sub && event.detail === 0 && menu.matches(":popover-open")) focusTo("first");
    });

    disposer.listen(trigger, "keydown", (event) => {
      const opens = sub ? forward(trigger, event.key) : event.key === "ArrowDown" || event.key === "ArrowUp";
      if (event.defaultPrevented || !opens) return;
      event.preventDefault();
      const to = event.key === "ArrowUp" ? "last" : "first";
      if (menu.matches(":popover-open")) {
        focusTo(to);
        return;
      }
      focusOnOpen = to;
      fromKeys = true;
      trigger.click();
    });

    disposer.listen(menu, "toggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.target !== menu) return;
      if (event.newState === "open") focusTo(focusOnOpen);
      else cancelSub();
      focusOnOpen = rest;
    });

    let typed = "";
    let typedTimer: ReturnType<typeof setTimeout> | undefined;
    disposer.add(() => clearTimeout(typedTimer));
    const findTyped = (key: string, all: HTMLElement[], from: number): HTMLElement | undefined => {
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => {
        typed = "";
      }, 500);
      typed += key.toLowerCase();
      const cycling = [...typed].every((letter) => letter === typed[0]);
      const text = cycling ? (typed[0] ?? "") : typed;
      const start = from < 0 ? 0 : from + (cycling ? 1 : 0);
      return [...all.slice(start), ...all.slice(0, start)].find((item) =>
        (item.textContent ?? "").trim().toLowerCase().startsWith(text),
      );
    };

    disposer.listen(menu, "keydown", (event) => {
      cancelSub();
      if (event.key === "Tab") {
        if (rootOf(menu) !== menu) return;
        trigger.focus();
        menu.hidePopover();
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (event.defaultPrevented || event.isComposing || menuOf(target) !== menu) return;
      const all = itemsOf(menu);
      const activeEl = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
      const at = activeEl ? all.indexOf(activeEl) : -1;
      let next: HTMLElement | undefined;

      switch (event.key) {
        case "ArrowDown":
          next = all[at < 0 ? 0 : Math.min(at + 1, all.length - 1)];
          break;
        case "ArrowUp":
          next = at < 0 ? all.at(-1) : all[Math.max(at - 1, 0)];
          break;
        case "Home":
          next = all[0];
          break;
        case "End":
          next = all.at(-1);
          break;
        case "ArrowLeft":
        case "ArrowRight":
          if (!sub || forward(menu, event.key)) return;
          event.preventDefault();
          trigger.focus();
          menu.hidePopover();
          return;
        case " ":
          if (typed === "" && all[at]?.matches("a")) {
            event.preventDefault();
            all[at]?.click();
            return;
          }
          if (typed === "") return;
          next = findTyped(event.key, all, at);
          break;
        default:
          if (event.key.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return;
          next = findTyped(event.key, all, at);
      }
      event.preventDefault();
      if (next) focusItem(next);
    });

    disposer.listen(menu, "pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target instanceof Element ? event.target : null;
      const item = target?.closest<HTMLElement>(".hdropdown-menu-item") ?? null;
      if (menuOf(target) !== menu) {
        cancelSub();
        return;
      }
      const focused = item ?? menu;
      if (doc.activeElement !== focused) focused.focus({ preventScroll: true });
      const open = openSubOf(menu);
      const wanted = item ? subOf(item) : null;
      if (open && open === wanted) {
        cancelSub();
        return;
      }
      if ((open || wanted) && subTimer === undefined) {
        subTimer = setTimeout(
          () => {
            subTimer = undefined;
            const now = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
            const settled = now && menu.contains(now) && menuOf(now) === menu ? subOf(now) : null;
            const shown = openSubOf(menu);
            if (shown && shown !== settled && !shown.contains(now)) shown.hidePopover();
            if (settled && !settled.matches(":popover-open")) settled.showPopover();
          },
          open ? 200 : 100,
        );
      }
    });

    disposer.listen(menu, "pointerleave", (event) => {
      if (event.pointerType === "mouse" && menu.contains(doc.activeElement)) {
        menu.focus({ preventScroll: true });
      }
    });

    const arrow = (direction: "up" | "down"): HTMLDivElement => {
      const element = doc.createElement("div");
      element.className = "hdropdown-menu-scroll";
      element.dataset.direction = direction;
      element.setAttribute("role", "presentation");
      element.setAttribute("aria-hidden", "true");
      element.hidden = true;
      return element;
    };
    const up = arrow("up");
    const down = arrow("down");
    const showArrow = (element: HTMLDivElement, shown: boolean): void => {
      if (element.hidden === shown) element.hidden = !shown;
    };
    const updateScroll = (): void => {
      showArrow(up, menu.scrollTop > 0);
      showArrow(down, menu.scrollTop + menu.clientHeight < menu.scrollHeight - 1);
    };
    const placeArrows = (): void => {
      if (menu.firstElementChild !== up) menu.prepend(up);
      if (menu.lastElementChild !== down) menu.append(down);
      updateScroll();
    };
    placeArrows();

    const observer = new MutationObserver(placeArrows);
    observer.observe(menu, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    disposer.observe(observer);
    if (typeof ResizeObserver === "function") {
      const resize = new ResizeObserver(updateScroll);
      resize.observe(menu);
      disposer.observe(resize);
    }
    disposer.listen(menu, "scroll", updateScroll, { passive: true });
    disposer.listen(menu, "toggle", updateScroll);
    disposer.listen(menu, "transitionend", updateScroll);
    disposer.add(() => {
      up.remove();
      down.remove();
    });

    let frame = 0;
    const stop = (): void => cancelAnimationFrame(frame);
    disposer.add(stop);
    for (const [element, way] of [
      [up, -1],
      [down, 1],
    ] as const) {
      disposer.listen(element, "pointerenter", () => {
        stop();
        let last = performance.now();
        const step = (now: number): void => {
          menu.scrollTop += way * 0.5 * (now - last);
          last = now;
          const more = way < 0 ? menu.scrollTop > 0 : menu.scrollTop + menu.clientHeight < menu.scrollHeight - 1;
          if (more) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      });
      disposer.listen(element, "pointerleave", stop);
    }

    disposer.listen(menu, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const item = target?.closest<HTMLElement>(".hdropdown-menu-item");
      if (!item || menuOf(item) !== menu || subOf(item)) return;
      if (item.matches("a") && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      rootOf(menu).hidePopover();
    });
  }

  return disposer.dispose;
}
