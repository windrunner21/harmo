import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundTimePickers = new WeakSet<HTMLButtonElement>();

export interface TimePickerChangeDetail {
  value: string;
}

/**
 * Initializes `.htime-picker[popovertarget]` triggers inside `root`:
 * - multi-column listbox keyboard navigation (ArrowUp/Down wrap, Home/End,
 *   RTL-aware ArrowLeft/Right across columns, Enter/Space to close),
 * - locale-aware 12-hour / 24-hour trigger label formatting via `Intl`,
 * - hidden `<input>` sync (24h `"HH:MM"`), form reset, and `harmo:time` events.
 */
export function initTimePicker(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const button of queryAll<HTMLButtonElement>(root, ".htime-picker[popovertarget]")) {
    if (boundTimePickers.has(button)) continue;
    const targetId = button.getAttribute("popovertarget");
    const popup = targetId ? doc.getElementById(targetId) : null;
    const valueEl = button.querySelector<HTMLElement>(".htime-picker-value");
    if (!popup || !valueEl) continue;

    const lists = [...popup.querySelectorAll<HTMLElement>(".htime-picker-column")];
    if (lists.length === 0) continue;

    boundTimePickers.add(button);
    disposer.add(() => boundTimePickers.delete(button));

    const name = button.dataset.name;
    const hidden = name
      ? popup.parentElement?.querySelector<HTMLInputElement>(`input[type="hidden"][name="${CSS.escape(name)}"]`) ?? null
      : popup.parentElement?.querySelector<HTMLInputElement>('input[type="hidden"]') ?? null;

    const locale =
      button.dataset.locale ||
      button.closest<HTMLElement>("[lang]")?.lang ||
      (typeof navigator !== "undefined" ? navigator.language : "en");

    const listOf = (kind: string): HTMLElement | null =>
      popup.querySelector<HTMLElement>(`[data-column="${kind}"]`);
    const twelve = Boolean(listOf("dayPeriod"));
    const format = new Intl.DateTimeFormat(locale, {
      calendar: "gregory",
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: twelve ? "h12" : "h23",
    });

    const chosenOf = (list: HTMLElement | null): HTMLElement | null =>
      list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? null;
    const numberOf = (list: HTMLElement | null): number | undefined => {
      const option = chosenOf(list);
      return option?.dataset.value !== undefined ? Number(option.dataset.value) : undefined;
    };

    const showChosen = (list: HTMLElement, center: boolean): void => {
      const option = chosenOf(list);
      if (!option) return;
      if (center) list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
      else if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
      else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
      }
    };

    const mark = (list: HTMLElement, option: HTMLElement): void => {
      for (const each of list.querySelectorAll<HTMLElement>('[role="option"]')) {
        each.setAttribute("aria-selected", String(each === option));
      }
      if (option.id) list.setAttribute("aria-activedescendant", option.id);
    };

    const fillIn = (): void => {
      for (const list of lists) {
        if (chosenOf(list)) continue;
        const kind = list.dataset.column;
        const first =
          kind === "hour" && twelve
            ? list.querySelector<HTMLElement>('[data-value="12"]')
            : list.querySelector<HTMLElement>('[role="option"]');
        if (first) mark(list, first);
      }
    };

    const update = (): void => {
      fillIn();
      const shown = numberOf(listOf("hour")) ?? 0;
      const minute = numberOf(listOf("minute")) ?? 0;
      const period = numberOf(listOf("dayPeriod")) ?? 0;
      const hour = twelve ? (shown % 12) + period * 12 : shown;
      const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      valueEl.textContent = format.format(new Date(Date.UTC(2026, 0, 1, hour, minute)));
      valueEl.removeAttribute("data-placeholder");
      if (hidden) hidden.value = time;
      for (const list of lists) showChosen(list, false);
      button.dispatchEvent(new CustomEvent<TimePickerChangeDetail>("harmo:time", { bubbles: true, detail: { value: time } }));
    };

    const pick = (list: HTMLElement, option: HTMLElement): void => {
      mark(list, option);
      update();
    };

    disposer.listen(popup, "toggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState !== "open") return;
      for (const list of lists) showChosen(list, true);
      lists[0]?.focus();
    });

    let pressingButton = false;
    disposer.listen(button, "pointerdown", () => {
      pressingButton = true;
    });
    disposer.listen(button, "click", () => {
      pressingButton = false;
    });
    disposer.listen(popup, "focusout", (event) => {
      const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      const pressed = next === button && pressingButton;
      pressingButton = false;
      if (next && !pressed && !popup.contains(next)) popup.hidePopover();
    });

    const initial = {
      text: valueEl.textContent ?? "",
      empty: valueEl.hasAttribute("data-placeholder"),
      time: hidden?.value ?? "",
      options: lists.map(chosenOf),
    };

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== button.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          valueEl.textContent = initial.text;
          valueEl.toggleAttribute("data-placeholder", initial.empty);
          if (hidden) hidden.value = initial.time;
          lists.forEach((list, place) => {
            const option = initial.options[place] ?? null;
            for (const each of list.querySelectorAll<HTMLElement>('[role="option"]')) {
              each.setAttribute("aria-selected", String(each === option));
            }
            if (option?.id) list.setAttribute("aria-activedescendant", option.id);
            else list.removeAttribute("aria-activedescendant");
          });
          button.dispatchEvent(
            new CustomEvent<TimePickerChangeDetail>("harmo:time", { bubbles: true, detail: { value: initial.time } }),
          );
        });
      },
      true,
    );

    lists.forEach((list, place) => {
      disposer.listen(list, "click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const option = target?.closest<HTMLElement>('[role="option"]');
        if (option) pick(list, option);
      });

      disposer.listen(list, "pointermove", () => list.removeAttribute("data-instant"));

      disposer.listen(list, "keydown", (event) => {
        const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
        if (options.length === 0) return;
        const chosen = chosenOf(list);
        const index = chosen ? options.indexOf(chosen) : -1;
        const go = (nextIndex: number): void => {
          const target = options[nextIndex];
          if (!target) return;
          event.preventDefault();
          list.setAttribute("data-instant", "");
          pick(list, target);
        };
        const forward = getComputedStyle(list).direction === "rtl" ? -1 : 1;
        if (event.key === "ArrowDown") go(index < 0 ? 0 : (index + 1) % options.length);
        else if (event.key === "ArrowUp") go(index < 0 ? options.length - 1 : (index - 1 + options.length) % options.length);
        else if (event.key === "Home") go(0);
        else if (event.key === "End") go(options.length - 1);
        else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          lists[place + (event.key === "ArrowRight" ? forward : -forward)]?.focus();
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          popup.hidePopover();
          button.focus();
        }
      });
    });
  }

  return disposer.dispose;
}
