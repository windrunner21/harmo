import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundListboxes = new WeakSet<HTMLElement>();

const CHECK_SVG = `<svg class="hoption-check" viewBox="5.845 5.87 14 14" aria-hidden="true" focusable="false"><path d="M11.4261 16.455C11.2261 16.455 11.0361 16.375 10.8961 16.235L8.06613 13.405C7.77613 13.115 7.77613 12.635 8.06613 12.345C8.35613 12.055 8.83613 12.055 9.12613 12.345L11.4261 14.645L16.5661 9.505C16.8561 9.215 17.3361 9.215 17.6261 9.505C17.9161 9.795 17.9161 10.275 17.6261 10.565L11.9561 16.235C11.8161 16.375 11.6261 16.455 11.4261 16.455Z" fill="currentColor" /></svg>`;

function createCheckMark(doc: Document): Element {
  const tpl = doc.createElement("template");
  tpl.innerHTML = CHECK_SVG;
  return tpl.content.firstElementChild!.cloneNode(true) as Element;
}

function updateTitles(listbox: HTMLElement): void {
  for (const label of listbox.querySelectorAll<HTMLElement>(".hoption-label")) {
    if (label.scrollWidth > label.clientWidth) label.title = label.textContent?.trim() ?? "";
    else label.removeAttribute("title");
  }
}

function labelOf(option: HTMLElement): string {
  let label: HTMLElement = option.querySelector<HTMLElement>(".hoption-label") ?? option;
  if (label.querySelector('[aria-hidden="true"]')) {
    label = label.cloneNode(true) as HTMLElement;
    for (const part of label.querySelectorAll('[aria-hidden="true"]')) part.remove();
  }
  return (label.textContent ?? "").trim().toLowerCase();
}

function searchTextOf(option: HTMLElement): string {
  const parts = [...option.querySelectorAll<HTMLElement>(".hoption-label, .hoption-description")].map((part) =>
    (part.textContent ?? "").trim(),
  );
  const keywords = option.dataset.keywords ?? "";
  return [...parts, keywords].join(" ").toLowerCase();
}

/**
 * Initializes `.hlistbox` inside `root`: keyboard navigation, type-ahead,
 * optional search input filtering, selection checkmarks, scroll arrows, and
 * truncated-label tooltips.
 */
export function initListbox(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const listboxes = queryAll<HTMLElement>(root, ".hlistbox").filter((el) => !boundListboxes.has(el));
  if (listboxes.length === 0) return disposer.dispose;

  const resized =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          for (const { target } of entries) {
            if (target instanceof HTMLElement && !target.closest(".hpopup:not(:popover-open)")) {
              updateTitles(target);
            }
          }
        })
      : null;
  if (resized) disposer.observe(resized);

  for (const listbox of listboxes) {
    boundListboxes.add(listbox);
    disposer.add(() => boundListboxes.delete(listbox));
    resized?.observe(listbox);

    const popup = listbox.closest<HTMLElement>(".hpopup");
    const trigger = popup?.id
      ? [...doc.querySelectorAll<HTMLElement>(`[popovertarget="${CSS.escape(popup.id)}"]`)].find(
          (element) => !popup.contains(element),
        ) ?? null
      : null;
    const search = popup?.querySelector<HTMLInputElement>(".hlistbox-search-input") ?? null;
    const mentions = listbox.closest<HTMLElement>(".hmentions");
    const field =
      search || !listbox.id
        ? null
        : mentions
          ? mentions.querySelector<HTMLElement>(".htextarea, .hinput")
          : doc.querySelector<HTMLElement>(`input[role="combobox"][aria-controls="${CSS.escape(listbox.id)}"]`);

    const suggesting = mentions !== null && field !== null;
    const freeText = field?.hasAttribute("data-free-text") ?? false;
    const commands = listbox.closest(".hcommand-menu, .hmentions") !== null;
    const owner: HTMLElement = search ?? field ?? (trigger?.getAttribute("role") === "combobox" ? trigger : listbox);
    const container: HTMLElement | HTMLDialogElement | null =
      popup ?? (field ? listbox.closest<HTMLDialogElement>("dialog") : null);

    const isOpen = (): boolean =>
      popup ? popup.matches(":popover-open") : container instanceof HTMLDialogElement ? container.open : false;
    const enabled = (): HTMLElement[] => [
      ...listbox.querySelectorAll<HTMLElement>(
        '.hoption:not([aria-disabled="true"], [hidden], .hoption-group[hidden] .hoption)',
      ),
    ];

    let active = listbox.querySelector<HTMLElement>(".hoption[data-active]");
    const highlight = (option: HTMLElement | null, { scroll = false } = {}): void => {
      if (option !== active) {
        active?.removeAttribute("data-active");
        active = option;
        if (option) {
          option.setAttribute("data-active", "");
          if (option.id) owner.setAttribute("aria-activedescendant", option.id);
        } else {
          const currentId = owner.getAttribute("aria-activedescendant") ?? "";
          const currentEl = currentId ? doc.getElementById(currentId) : null;
          if (!currentEl || listbox.contains(currentEl)) owner.removeAttribute("aria-activedescendant");
        }
      }
      if (option && scroll) option.scrollIntoView({ block: "nearest" });
    };

    let typed = "";
    let typedTimer: ReturnType<typeof setTimeout> | undefined;
    disposer.add(() => clearTimeout(typedTimer));

    const findTyped = (key: string): HTMLElement | undefined => {
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => {
        typed = "";
      }, 500);
      typed += key.toLowerCase();
      const cycling = [...typed].every((letter) => letter === typed[0]);
      const text = cycling ? (typed[0] ?? "") : typed;
      const options = enabled();
      const selected = listbox.querySelector<HTMLElement>('.hoption[aria-selected="true"]');
      const from = active ? options.indexOf(active) : selected ? options.indexOf(selected) : -1;
      const start = from < 0 ? 0 : from + (cycling ? 1 : 0);
      const ordered = [...options.slice(start), ...options.slice(0, start)];
      return ordered.find((option) => labelOf(option).startsWith(text));
    };

    if (search && popup) {
      const options = [...listbox.querySelectorAll<HTMLElement>(".hoption")];
      const groups = [...listbox.querySelectorAll<HTMLElement>(".hoption-group")];
      const empty = listbox.nextElementSibling?.matches(".hlistbox-empty")
        ? (listbox.nextElementSibling as HTMLElement)
        : null;
      const unmatched = new WeakSet<HTMLElement>();
      const show = (element: HTMLElement, shown: boolean): void => {
        if (shown && unmatched.has(element)) {
          element.hidden = false;
          unmatched.delete(element);
        } else if (!shown && !element.hidden) {
          element.hidden = true;
          unmatched.add(element);
        }
      };

      disposer.listen(search, "input", () => {
        const query = search.value.trim().toLowerCase();
        for (const option of options) show(option, searchTextOf(option).includes(query));
        for (const group of groups) show(group, group.querySelector(".hoption:not([hidden])") !== null);
        if (empty && options.length) {
          const none = !listbox.querySelector(".hoption:not([hidden], .hoption-group[hidden] .hoption)");
          empty.textContent = none ? (search.dataset.emptyLabel ?? "") : "";
        }
        highlight(enabled()[0] ?? null, { scroll: true });
        requestAnimationFrame(() => updateTitles(listbox));
      });

      disposer.listen(
        popup,
        "beforetoggle",
        (rawEvent) => {
          const event = rawEvent as ToggleEvent;
          if (event.target !== popup || event.newState !== "open" || !search.value || !options.length) return;
          search.value = "";
          search.dispatchEvent(new Event("input"));
        },
        { capture: true },
      );
    }

    disposer.listen(listbox, "harmo:highlight", (rawEvent) => {
      const event = rawEvent as CustomEvent<HTMLElement | null>;
      highlight(event.detail ?? null, { scroll: true });
    });

    let pointing = false;
    disposer.listen(listbox, "pointermove", (event) => {
      pointing = true;
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption") ?? null;
      highlight(option?.getAttribute("aria-disabled") === "true" ? null : option);
    });
    disposer.listen(listbox, "pointerleave", () => {
      if (pointing) highlight(null);
      pointing = false;
    });
    disposer.listen(listbox, "mousedown", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".hoption")) event.preventDefault();
    });

    disposer.listen(listbox, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (!option || option.getAttribute("aria-disabled") === "true" || commands || event.defaultPrevented) return;

      if (listbox.getAttribute("aria-multiselectable") === "true") {
        option.setAttribute("aria-selected", String(option.getAttribute("aria-selected") !== "true"));
        return;
      }
      if (freeText) {
        popup?.hidePopover();
        return;
      }
      const previous = listbox.querySelector<HTMLElement>('.hoption[aria-selected="true"]');
      if (previous !== option) {
        const check = listbox.querySelector(".hoption-check") ?? createCheckMark(doc);
        previous?.setAttribute("aria-selected", "false");
        option.setAttribute("aria-selected", "true");
        option.append(check);
      }
      popup?.hidePopover();
    });

    // Scroll arrows
    const arrow = (direction: "up" | "down"): HTMLLIElement => {
      const item = doc.createElement("li");
      item.className = "hlistbox-scroll";
      item.dataset.direction = direction;
      item.setAttribute("role", "presentation");
      item.setAttribute("aria-hidden", "true");
      item.hidden = true;
      return item;
    };
    const up = arrow("up");
    const down = arrow("down");
    const showArrow = (item: HTMLLIElement, shown: boolean): void => {
      if (item.hidden === shown) item.hidden = !shown;
    };
    const updateScroll = (): void => {
      showArrow(up, listbox.scrollTop > 0);
      showArrow(down, listbox.scrollTop + listbox.clientHeight < listbox.scrollHeight - 1);
    };
    const placeArrows = (): void => {
      if (listbox.firstElementChild !== up) listbox.prepend(up);
      if (listbox.lastElementChild !== down) listbox.append(down);
      updateScroll();
    };
    placeArrows();

    const listMutObserver = new MutationObserver(placeArrows);
    listMutObserver.observe(listbox, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    disposer.observe(listMutObserver);
    if (typeof ResizeObserver === "function") {
      const scrollResize = new ResizeObserver(updateScroll);
      scrollResize.observe(listbox);
      disposer.observe(scrollResize);
    }
    disposer.listen(listbox, "scroll", updateScroll, { passive: true });
    disposer.add(() => {
      up.remove();
      down.remove();
    });

    let scrollFrame = 0;
    const stopScroll = (): void => cancelAnimationFrame(scrollFrame);
    disposer.add(stopScroll);
    for (const [item, way] of [
      [up, -1],
      [down, 1],
    ] as const) {
      disposer.listen(item, "pointerenter", () => {
        stopScroll();
        let last = performance.now();
        const step = (now: number): void => {
          listbox.scrollTop += way * 0.5 * (now - last);
          last = now;
          updateScroll();
          if (!item.hidden) scrollFrame = requestAnimationFrame(step);
        };
        scrollFrame = requestAnimationFrame(step);
      });
      disposer.listen(item, "pointerleave", stopScroll);
    }

    if (!container) continue;

    let opening: HTMLElement | null = null;
    disposer.listen(container, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.defaultPrevented) {
        opening = null;
        return;
      }
      if (event.newState === "open") {
        const selected = listbox.querySelector<HTMLElement>(
          '.hoption[aria-selected="true"]:not([aria-disabled="true"], [hidden])',
        );
        highlight(opening ?? (freeText ? null : (selected ?? enabled()[0] ?? null)));
      } else {
        highlight(null);
        clearTimeout(typedTimer);
        typed = "";
      }
      opening = null;
    });

    disposer.listen(container, "toggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState !== "open") return;
      if (owner !== trigger && owner !== field) owner.focus();
      active?.scrollIntoView({ block: "nearest" });
      requestAnimationFrame(() => updateTitles(listbox));
    });

    if (search && popup && trigger?.getAttribute("role") === "combobox") {
      disposer.listen(trigger, "keydown", (event) => {
        if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || event.defaultPrevented || isOpen()) return;
        event.preventDefault();
        if (search.value) {
          search.value = "";
          search.dispatchEvent(new Event("input"));
        }
        opening = event.key === "ArrowUp" ? (enabled()[0] ?? null) : null;
        popup.showPopover();
      });
    }

    if (popup && (owner === listbox || owner === search)) {
      disposer.listen(popup, "keydown", (event) => {
        if (event.key !== "Tab" || event.defaultPrevented) return;
        setTimeout(() => {
          if (popup.matches(":popover-open") && !popup.contains(doc.activeElement)) popup.hidePopover();
        });
      });
    }

    let swallowSpace = false;
    disposer.listen(owner, "keyup", (event) => {
      if (event.key === " " && swallowSpace) {
        event.preventDefault();
        swallowSpace = false;
      }
    });

    disposer.listen(owner, "keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if ((owner === trigger || owner === field) && event.defaultPrevented) return;
      const open = isOpen();
      if (suggesting && !open) return;
      const typing = owner === search || owner === field;
      const typeahead =
        !typing &&
        event.key.length === 1 &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key !== " " || typed !== "");
      const options = typeahead ? [] : enabled();
      const index = active ? options.indexOf(active) : -1;
      let next: HTMLElement | undefined;

      if (typeahead) {
        next = findTyped(event.key);
        if (owner === trigger) swallowSpace = event.key === " ";
        event.preventDefault();
        if (!next) return;
      } else {
        switch (event.key) {
          case "ArrowDown":
            next = index < 0 ? options[0] : options[Math.min(index + 1, options.length - 1)];
            break;
          case "ArrowUp":
            next = index < 0 ? options.at(-1) : options[Math.max(index - 1, 0)];
            break;
          case "Home":
            if (typing) return;
            next = options[0];
            break;
          case "End":
            if (typing) return;
            next = options.at(-1);
            break;
          case "Enter":
          case " ":
            if (event.key === " " && typing) return;
            if (!open) return;
            if (!active) {
              if (owner === search) event.preventDefault();
              return;
            }
            event.preventDefault();
            if (owner === trigger) swallowSpace = event.key === " ";
            active.click();
            return;
          case "Tab":
            if (open && (owner === trigger || owner === field)) popup?.hidePopover();
            return;
          default:
            return;
        }
        event.preventDefault();
      }

      if (!open) {
        if (popup && owner === field && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          const selected = listbox.querySelector<HTMLElement>(
            '.hoption[aria-selected="true"]:not([aria-disabled="true"], [hidden])',
          );
          opening = (event.key === "ArrowUp" ? options.at(-1) : (selected ?? options[0])) ?? null;
          popup.showPopover();
          return;
        }
        if (popup && owner === trigger) {
          opening =
            (typeahead
              ? next
              : event.key === "ArrowUp" || event.key === "Home"
                ? options[0]
                : event.key === "End"
                  ? options.at(-1)
                  : null) ?? null;
          popup.showPopover();
        }
        return;
      }
      highlight(next ?? null, { scroll: true });
    });
  }

  return disposer.dispose;
}
