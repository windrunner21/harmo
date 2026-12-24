import { Disposer, longestCssTime, type Cleanup } from "./types.ts";

export type ToastStatus = "info" | "success" | "warning" | "error";

export interface ToastAction {
  label: string;
  onClick?: (event: MouseEvent) => void;
}

export interface ToastOptions {
  id?: string;
  title: string;
  description?: string;
  status?: ToastStatus;
  duration?: number;
  action?: ToastAction;
}

export interface ToasterIcons {
  info: string;
  success: string;
  warning: string;
  error: string;
}

export interface ToasterOptions {
  icons?: Partial<ToasterIcons>;
  duration?: number;
}

export interface ToasterController {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
  clear: () => void;
  destroy: Cleanup;
}

interface ToastEntry {
  id: string;
  item: HTMLLIElement;
  width: number;
  height: number;
  remaining: number;
  started: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

const DEFAULT_ICONS: ToasterIcons = {
  success:
    '<svg class="htoast-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9" /><path d="M6.5 10.25L8.75 12.5L13.5 7.75" /></svg>',
  error:
    '<svg class="htoast-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="9" /><path d="M7 7L13 13" /><path d="M13 7L7 13" /></svg>',
  warning:
    '<svg class="htoast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z" /><path d="M12 9V13.5" /><path d="M12 16.9922V17.0022" /></svg>',
  info:
    '<svg class="htoast-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25ZM12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25Z" fill="currentColor" /><path d="M12 10.25C12.41 10.25 12.75 10.59 12.75 11V16C12.75 16.41 12.41 16.75 12 16.75C11.59 16.75 11.25 16.41 11.25 16V11C11.25 10.59 11.59 10.25 12 10.25Z" fill="currentColor" /><circle cx="12" cy="8" r="1" fill="currentColor" /></svg>',
};

const controllers = new WeakMap<HTMLElement, ToasterController>();
const defaultByDoc = new WeakMap<Document, ToasterController>();

/**
 * Sends a toast to the document's active `.htoaster` controller (initialized
 * via `initToaster` or `initHarmo`).
 */
export function toast(options: ToastOptions, doc: Document = document): string {
  const active = defaultByDoc.get(doc);
  if (active) return active.toast(options);
  const el = doc.querySelector<HTMLElement>(".htoaster");
  if (!el) return "";
  return initToaster(el).toast(options);
}

/**
 * Dismisses a toast by id on the document's active `.htoaster` controller.
 */
export function dismissToast(id: string, doc: Document = document): void {
  defaultByDoc.get(doc)?.dismiss(id);
}

/**
 * Initializes a `<section class="htoaster" popover="manual">` element with
 * Dynamic Island-style shape morphing, stacking, F8 keyboard focus, pause on
 * hover/focus, sequential exits, live-region announcements, and modal dialog
 * reparenting.
 */
export function initToaster(
  element: HTMLElement | null = document.querySelector<HTMLElement>(".htoaster"),
  config: ToasterOptions = {},
): ToasterController {
  if (!element) {
    return {
      toast: () => "",
      dismiss: () => {},
      clear: () => {},
      destroy: () => {},
    };
  }
  const existing = controllers.get(element);
  if (existing) return existing;

  const doc = element.ownerDocument ?? document;
  const list = element.querySelector<HTMLElement>(".htoaster-list");
  const polite = element.querySelector<HTMLElement>('.htoaster-announce[role="status"]');
  const assertive = element.querySelector<HTMLElement>('.htoaster-announce[role="alert"]');
  if (!list) {
    return {
      toast: () => "",
      dismiss: () => {},
      clear: () => {},
      destroy: () => {},
    };
  }

  const disposer = new Disposer();
  const icons: ToasterIcons = { ...DEFAULT_ICONS, ...config.icons };
  const defaultDuration = config.duration ?? 4000;
  const EXIT_SPACING = 700;
  const LONGEST = 2 ** 31 - 1;
  const fine = typeof matchMedia === "function" ? matchMedia("(hover: hover) and (pointer: fine)") : null;

  const toasts = new Map<HTMLLIElement, ToastEntry>();
  const due = new Set<ToastEntry>();
  let count = 0;
  let reach = 0;
  let lastExit = 0;
  let exitTimer: ReturnType<typeof setTimeout> | undefined;
  let returnTo: Element | null = null;
  let hovered = false;
  let summoned = false;

  const isTop = (): boolean => element.dataset.position?.startsWith("top") ?? false;
  let wasTop = isTop();
  const syncOrder = (): void => {
    const nowTop = isTop();
    if (nowTop !== wasTop) {
      wasTop = nowTop;
      for (const item of [...list.children].reverse().slice(1)) list.append(item);
    }
  };
  const paused = (): boolean => element.hasAttribute("data-expanded") || doc.hidden;
  const find = (id: string): ToastEntry | undefined => [...toasts.values()].find((entry) => entry.id === id);

  const buildBody = (options: ToastOptions, id: string): HTMLDivElement => {
    const bodyEl = doc.createElement("div");
    bodyEl.className = "htoast-body";
    bodyEl.innerHTML = icons[options.status ?? "info"];
    const content = doc.createElement("div");
    content.className = "htoast-content";
    const title = doc.createElement("span");
    title.className = "htoast-title";
    title.textContent = options.title;
    content.append(title);
    if (options.description) {
      const description = doc.createElement("span");
      description.className = "htoast-description";
      description.textContent = options.description;
      content.append(description);
    }
    bodyEl.append(content);
    if (options.action) {
      const action = options.action;
      const button = doc.createElement("button");
      button.className = "hbutton";
      button.type = "button";
      button.dataset.variant = "secondary";
      button.dataset.size = "small";
      const label = doc.createElement("span");
      label.className = "hbutton-label";
      label.textContent = action.label;
      button.append(label);
      button.addEventListener("click", (event) => {
        action.onClick?.(event);
        if (!event.defaultPrevented) dismiss(id);
      });
      bodyEl.append(button);
    }
    return bodyEl;
  };

  const natural = (entry: ToastEntry): { width: number; height: number; text: number } => {
    const content = entry.item.querySelector<HTMLElement>(":scope > .htoast-body:not([data-leaving])");
    const words = content?.querySelector<HTMLElement>(":scope > .htoast-content");
    if (!content || !words) return { width: entry.width, height: entry.height, text: Number.NaN };
    words.style.flex = "none";
    words.style.inlineSize = "max-content";
    const text = Math.floor(Number.parseFloat(getComputedStyle(words).width));
    words.style.flex = "";
    words.style.inlineSize = "";
    content.style.inlineSize = "max-content";
    const width = Math.ceil(Number.parseFloat(getComputedStyle(content).width));
    content.style.inlineSize = `${width}px`;
    if (Number.isFinite(text)) content.style.setProperty("--htoast-content-width", `${text}px`);
    const height = Number.parseFloat(getComputedStyle(content).height);
    content.style.inlineSize = "";
    content.style.removeProperty("--htoast-content-width");
    return { width: width + 2, height: height + 2, text };
  };

  const measure = (entry: ToastEntry, dims = natural(entry)): void => {
    const { width, height, text } = dims;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    entry.item.style.setProperty("--htoast-body-width", `${width - 2}px`);
    entry.item.style.setProperty("--htoast-width", `${width}px`);
    entry.item.style.setProperty("--htoast-height", `${height}px`);
    if (Number.isFinite(text)) entry.item.style.setProperty("--htoast-content-width", `${text}px`);
    entry.width = width;
    entry.height = height;
  };

  const size = (): void => {
    const front = Number.parseFloat(element.style.getPropertyValue("--htoaster-front-width")) || 0;
    const expanded = element.hasAttribute("data-expanded");
    const widths = [...list.children]
      .filter((item): item is HTMLElement => item instanceof HTMLElement && (expanded || item.hasAttribute("data-front")))
      .map((item) => Number.parseFloat(item.style.getPropertyValue("--htoast-width")) || 0);
    const width = Math.max(front, ...widths);
    if (width) element.style.setProperty("--htoaster-width", `${width}px`);
  };

  const fit = (): void => {
    const maxHeight = Number.parseFloat(getComputedStyle(element).maxHeight);
    const tall = Number.isFinite(maxHeight) && reach > maxHeight + 0.5;
    element.toggleAttribute("data-overflowing", element.hasAttribute("data-expanded") && tall);
  };

  const setExpanded = (on: boolean): void => {
    const next = on && toasts.size > 0;
    if (element.hasAttribute("data-expanded") === next) return;
    element.toggleAttribute("data-expanded", next);
    size();
    fit();
    syncTimers();
  };

  const layout = (): void => {
    const live = [...toasts.keys()].reverse();
    const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
    let offset = 0;
    live.forEach((item, index) => {
      const entry = toasts.get(item);
      if (!entry) return;
      item.style.setProperty("--htoast-index", String(index));
      item.style.setProperty("--htoast-offset", `${offset}px`);
      item.toggleAttribute("data-front", index === 0);
      item.toggleAttribute("data-beyond", index > 2);
      offset += entry.height + gap;
    });
    const front = live[0] ? toasts.get(live[0]) : undefined;
    if (front) {
      element.style.setProperty("--htoaster-front-width", `${front.width}px`);
      element.style.setProperty("--htoaster-front-height", `${front.height}px`);
      element.style.setProperty("--htoaster-spread", `${offset - front.height - gap}px`);
    }
    reach = live.length ? offset - gap : 0;
    if (!live.length) setExpanded(false);
    size();
    fit();
  };

  let watchFrame = 0;
  const watch =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(() => {
          cancelAnimationFrame(watchFrame);
          watchFrame = requestAnimationFrame(() => {
            let changed = false;
            for (const entry of toasts.values()) {
              const next = natural(entry);
              if (!Number.isFinite(next.width) || !Number.isFinite(next.height)) continue;
              if (Math.abs(next.width - entry.width) <= 0.5 && Math.abs(next.height - entry.height) <= 0.5) continue;
              measure(entry, next);
              changed = true;
            }
            if (changed) layout();
          });
        })
      : null;
  if (watch) disposer.observe(watch);
  disposer.add(() => cancelAnimationFrame(watchFrame));

  const leaveInTurn = (): void => {
    clearTimeout(exitTimer);
    if (!due.size || paused()) return;
    const wait = lastExit + EXIT_SPACING - Date.now();
    if (wait > 0) {
      exitTimer = setTimeout(leaveInTurn, wait);
      return;
    }
    const oldest = [...toasts.values()].find((entry) => due.has(entry));
    if (!oldest) {
      due.clear();
      return;
    }
    lastExit = Date.now();
    dismiss(oldest.id);
    if (due.size) exitTimer = setTimeout(leaveInTurn, EXIT_SPACING);
  };

  const run = (entry: ToastEntry): void => {
    clearTimeout(entry.timer);
    entry.timer = undefined;
    if (entry.remaining === Infinity || paused() || due.has(entry)) return;
    entry.started = Date.now();
    entry.timer = setTimeout(() => {
      entry.timer = undefined;
      due.add(entry);
      leaveInTurn();
    }, entry.remaining);
  };

  const hold = (entry: ToastEntry): void => {
    if (entry.timer === undefined) return;
    clearTimeout(entry.timer);
    entry.timer = undefined;
    entry.remaining -= Date.now() - entry.started;
  };

  const syncTimers = (): void => {
    for (const entry of toasts.values()) {
      if (paused()) hold(entry);
      else if (entry.timer === undefined) run(entry);
    }
    leaveInTurn();
  };

  const announce = (options: ToastOptions): void => {
    const announcer = options.status === "error" || options.status === "warning" ? assertive : polite;
    if (!announcer) return;
    const lines = [options.title, options.description].filter((line): line is string => Boolean(line));
    setTimeout(() => {
      const note = doc.createElement("div");
      for (const line of lines) {
        const paragraph = doc.createElement("p");
        paragraph.textContent = line;
        note.append(paragraph);
      }
      announcer.append(note);
      setTimeout(() => note.remove(), 1500);
    }, 100);
  };

  const giveFocusBack = (): void => {
    const back = returnTo;
    returnTo = null;
    if (back instanceof HTMLElement && back.isConnected && !element.contains(back)) back.focus();
    if (doc.activeElement instanceof HTMLElement && element.contains(doc.activeElement)) doc.activeElement.blur();
  };

  const showToast = (options: ToastOptions): string => {
    syncOrder();
    const id = options.id ?? `htoast-${++count}`;
    let entry = find(id);
    const content = buildBody(options, id);
    if (entry) {
      const old = entry.item.querySelector<HTMLElement>(":scope > .htoast-body:not([data-leaving])");
      const hadFocus = Boolean(old?.contains(doc.activeElement));
      const oldContent = old?.querySelector<HTMLElement>(".htoast-content");
      if (oldContent) watch?.unobserve(oldContent);
      if (old) {
        old.style.inlineSize = `${entry.width - 2}px`;
        old.setAttribute("data-leaving", "");
        old.inert = true;
        const gone = (): void => old.remove();
        old.addEventListener("animationend", gone, { once: true });
        if (!old.getAnimations?.().length) gone();
        else setTimeout(gone, longestCssTime(getComputedStyle(old).animationDuration) + 50);
      }
      entry.item.append(content);
      if (hadFocus) element.focus();
    } else {
      const item = doc.createElement("li");
      item.className = "htoast";
      item.append(content);
      if (isTop()) list.prepend(item);
      else list.append(item);
      entry = { id, item, width: 0, height: 0, remaining: defaultDuration, started: 0, timer: undefined };
      toasts.set(item, entry);
    }
    entry.item.dataset.status = options.status ?? "info";
    announce(options);
    measure(entry);
    const contentEl = content.querySelector<HTMLElement>(".htoast-content");
    if (contentEl) watch?.observe(contentEl);
    due.delete(entry);
    const duration = options.duration ?? defaultDuration;
    entry.remaining = duration >= LONGEST ? Infinity : duration;
    layout();
    run(entry);
    return id;
  };

  const dismiss = (id: string): void => {
    const entry = find(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    toasts.delete(entry.item);
    due.delete(entry);
    const contentEl = entry.item.querySelector<HTMLElement>(":scope > .htoast-body:not([data-leaving]) > .htoast-content");
    if (contentEl) watch?.unobserve(contentEl);
    const hadFocus = entry.item.contains(doc.activeElement);
    entry.item.setAttribute("data-removed", "");
    entry.item.inert = true;
    if (hadFocus || (!toasts.size && element.contains(doc.activeElement))) {
      if (toasts.size) element.focus();
      else giveFocusBack();
    }
    layout();
    const ms = longestCssTime(getComputedStyle(entry.item).transitionDuration);
    setTimeout(() => {
      entry.item.remove();
      size();
    }, ms + 50);
  };

  const clear = (): void => {
    for (const entry of [...toasts.values()]) dismiss(entry.id);
  };

  const updateExpanded = (): void => {
    if (!element.contains(doc.activeElement)) summoned = false;
    setExpanded(hovered || summoned || element.matches(":focus-visible, :has(:focus-visible)"));
  };

  disposer.listen(element, "pointerenter", (event) => {
    if (event.pointerType !== "mouse" || (fine && !fine.matches)) return;
    hovered = true;
    updateExpanded();
  });
  disposer.listen(element, "pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = false;
    updateExpanded();
  });
  disposer.listen(element, "pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    hovered = true;
    updateExpanded();
  });
  disposer.listen(doc, "pointerdown", (event) => {
    if (event.pointerType === "mouse" || (event.target instanceof Node && element.contains(event.target))) return;
    hovered = false;
    updateExpanded();
  });
  disposer.listen(element, "focusin", updateExpanded);
  disposer.listen(element, "focusout", () => requestAnimationFrame(updateExpanded));
  disposer.listen(doc, "visibilitychange", syncTimers);

  disposer.listen(doc, "keydown", (event) => {
    if (event.key === "F8" && toasts.size) {
      event.preventDefault();
      if (!element.contains(doc.activeElement)) returnTo = doc.activeElement;
      summoned = true;
      element.focus();
      updateExpanded();
    } else if (event.key === "Escape" && element.contains(doc.activeElement)) {
      event.preventDefault();
      giveFocusBack();
    }
  });

  disposer.listen(doc, "harmo:toast", (rawEvent) => {
    const detail = (rawEvent as CustomEvent<ToastOptions>).detail;
    if (detail?.title) showToast(detail);
  });

  const posObserver = new MutationObserver(() => {
    syncOrder();
    for (const entry of toasts.values()) measure(entry);
    layout();
  });
  posObserver.observe(element, { attributes: true, attributeFilter: ["data-position"] });
  disposer.observe(posObserver);

  let frame = 0;
  const remeasure = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      for (const entry of toasts.values()) measure(entry);
      layout();
    });
  };
  disposer.add(() => cancelAnimationFrame(frame));
  if (typeof window !== "undefined") disposer.listen(window, "resize", remeasure);
  doc.fonts?.addEventListener("loadingdone", remeasure);
  disposer.add(() => doc.fonts?.removeEventListener("loadingdone", remeasure));

  // Modal dialog reparenting so toasts stay interactive and announced above open modals
  const home = { parent: element.parentElement, next: element.nextSibling };
  const modals: HTMLDialogElement[] = [];

  const note = (): HTMLElement[] => {
    const noted: HTMLElement[] = [];
    for (const item of list.children) {
      if (!(item instanceof HTMLElement)) continue;
      const style = getComputedStyle(item);
      item.style.setProperty("--htoast-moved-opacity", style.opacity);
      item.style.setProperty("--htoast-moved-transform", style.transform);
      item.style.setProperty("--htoast-moved-width", style.width);
      item.style.setProperty("--htoast-moved-height", style.height);
      noted.push(item);
      for (const content of item.querySelectorAll<HTMLElement>(":scope > .htoast-body")) {
        if (content.hasAttribute("data-leaving")) {
          const anim = content.getAnimations?.()[0];
          content.style.animationDelay = `-${Number(anim?.currentTime ?? 0)}ms`;
          continue;
        }
        const contentStyle = getComputedStyle(content);
        item.style.setProperty("--htoast-moved-body-opacity", contentStyle.opacity);
        item.style.setProperty("--htoast-moved-body-filter", contentStyle.filter);
        noted.push(content);
      }
    }
    for (const node of noted) node.setAttribute("data-moved", "");
    return noted;
  };

  const place = (): void => {
    const modal = modals.at(-1);
    const inPlace = modal ? element.parentElement === modal : element.parentElement === home.parent;
    if (inPlace && element.matches(":popover-open")) return;
    const noted = note();
    if (element.hasAttribute("popover") && element.matches(":popover-open")) element.hidePopover();
    if (modal) modal.append(element);
    else if (home.parent) {
      home.parent.insertBefore(element, home.next?.parentNode === home.parent ? home.next : null);
    }
    if (element.hasAttribute("popover") && typeof element.showPopover === "function") element.showPopover();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        for (const node of noted) node.removeAttribute("data-moved");
      }),
    );
  };

  const enter = (dialog: HTMLDialogElement): void => {
    if (modals.includes(dialog)) return;
    modals.push(dialog);
    place();
  };
  const leave = (dialog: HTMLDialogElement): void => {
    const index = modals.indexOf(dialog);
    if (index < 0) return;
    modals.splice(index, 1);
    place();
  };

  disposer.listen(
    doc,
    "toggle",
    (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      const dialog = event.target;
      if (
        dialog instanceof HTMLDialogElement &&
        event.newState === "open" &&
        dialog.matches(":modal") &&
        !dialog.hasAttribute("data-closing")
      ) {
        enter(dialog);
      }
    },
    true,
  );
  disposer.listen(
    doc,
    "beforetoggle",
    (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.target instanceof HTMLDialogElement && event.newState === "closed") leave(event.target);
    },
    true,
  );

  if (doc.body) {
    const bodyObserver = new MutationObserver((records) => {
      if (!modals.length) return;
      for (const { removedNodes } of records) {
        if (!removedNodes.length) continue;
        for (const open of [...modals]) if (!open.isConnected) leave(open);
      }
    });
    bodyObserver.observe(doc.body, { subtree: true, childList: true });
    disposer.observe(bodyObserver);
  }

  const openDialogs = [...doc.querySelectorAll<HTMLDialogElement>("dialog")].filter((d) => d.matches(":modal"));
  const focused = openDialogs.filter((d) => d.contains(doc.activeElement)).at(-1);
  modals.push(...openDialogs.filter((d) => d !== focused), ...(focused ? [focused] : []));
  place();

  disposer.add(() => {
    clearTimeout(exitTimer);
    for (const entry of toasts.values()) clearTimeout(entry.timer);
    controllers.delete(element);
    if (defaultByDoc.get(doc) === controller) defaultByDoc.delete(doc);
  });

  const controller: ToasterController = {
    toast: showToast,
    dismiss,
    clear,
    destroy: disposer.dispose,
  };
  controllers.set(element, controller);
  defaultByDoc.set(doc, controller);
  return controller;
}
