import { setDatePickerValue, type DatePickerChangeDetail } from "./date-picker.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundDateFilters = new WeakSet<HTMLButtonElement>();

const SECONDS: Record<string, number> = {
  minutes: 60,
  hours: 3600,
  days: 86400,
  weeks: 604800,
  months: 2678400,
};
const LONGEST = 50000000000;
const FIRST_DAY = "0100-01-03";
const LAST_DAY = "9999-12-28";

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

function localDate(moment: Date): string {
  return `${pad(moment.getFullYear(), 4)}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

function momentOf(date: string, hours = 0, minutes = 0, seconds = 0): Date {
  const [year = 2000, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day, hours, minutes, seconds);
}

function secondsOf(moment: Date): number {
  return Math.floor(moment.getTime() / 1000);
}

function dayOf(seconds: number): string {
  return localDate(new Date(seconds * 1000));
}

function startOfDay(date: string): number {
  return secondsOf(momentOf(date));
}

function endOfDay(date: string): number {
  return secondsOf(momentOf(date, 24)) - 1;
}

function isOneWholeDay(gte: number, lte: number): boolean {
  return gte === startOfDay(dayOf(gte)) && lte === endOfDay(dayOf(gte));
}

function monthsBefore(now: Date, months: number): Date {
  const last = new Date(now.getFullYear(), now.getMonth() - months + 1, 0);
  const day = Math.min(now.getDate(), last.getDate());
  return new Date(last.getFullYear(), last.getMonth(), day, now.getHours(), now.getMinutes(), now.getSeconds());
}

export interface DateFilterRange {
  gte: number | null;
  lte: number | null;
}

/**
 * Initializes `.hfilter-chip[aria-haspopup="dialog"]` chips targeting a
 * `.hdate-filter` popover inside `root`:
 * - supports `"last"`, `"equal"`, `"between"`, `"after"`, and `"before"` conditions,
 * - computes Unix-second `{ gte, lte }` bounds and formats the chip value pill
 *   with `Intl.DateTimeFormat.formatRange`,
 * - validates invalid and out-of-order dates using `data-invalid-message` and
 *   `data-order-message` on `.hdate-filter-message`,
 * - responds to `harmo:filter-reset` and dispatches `harmo:date-filter` (`{ gte, lte }`).
 */
export function initDateFilter(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  const popupOf = (button: Element | null): HTMLElement | null => {
    const id = button?.getAttribute("popovertarget");
    return id ? doc.getElementById(id) : null;
  };

  for (const chip of queryAll<HTMLButtonElement>(root, '.hfilter-chip[aria-haspopup="dialog"]')) {
    if (boundDateFilters.has(chip)) continue;
    const popup = popupOf(chip);
    if (!popup || !popup.classList.contains("hdate-filter")) continue;

    const selects = popup.querySelectorAll<HTMLElement>(":scope .hselect");
    const conditionSelect = selects[0];
    const unitSelect = selects[1];
    const conditionPopup = popupOf(conditionSelect ?? null);
    const unitPopup = popupOf(unitSelect ?? null);
    const conditions = conditionPopup?.querySelector<HTMLElement>(".hlistbox") ?? null;
    const units = unitPopup?.querySelector<HTMLElement>(".hlistbox") ?? null;
    const fieldRows = popup.querySelectorAll<HTMLElement>(".hdate-filter-fields");
    const lastRow = fieldRows[0];
    const datesRow = fieldRows[1];
    const amount = lastRow?.querySelector<HTMLInputElement>(".hinput") ?? null;
    const pickers = popup.querySelectorAll<HTMLElement>(".hdate-picker");
    const first = pickers[0];
    const second = pickers[1];
    const and = popup.querySelector<HTMLElement>(".hdate-filter-and");
    const actionButtons = popup.querySelectorAll<HTMLButtonElement>(".hdate-filter-actions > .hbutton");
    const clear = actionButtons[0];
    const apply = actionButtons[1];

    if (
      !conditionSelect ||
      !unitSelect ||
      !conditionPopup ||
      !unitPopup ||
      !conditions ||
      !units ||
      !lastRow ||
      !datesRow ||
      !amount ||
      !first ||
      !second ||
      !and ||
      !clear ||
      !apply
    ) {
      continue;
    }

    const calendarOf = (picker: HTMLElement): HTMLElement | null =>
      popupOf(picker.querySelector(".hbutton"))?.querySelector<HTMLElement>(".hcalendar") ?? null;
    const firstCalendar = calendarOf(first);
    const secondCalendar = calendarOf(second);
    const firstInput = first.querySelector<HTMLInputElement>(".hinput");
    const secondInput = second.querySelector<HTMLInputElement>(".hinput");
    if (!firstCalendar || !secondCalendar || !firstInput || !secondInput) continue;

    boundDateFilters.add(chip);
    disposer.add(() => boundDateFilters.delete(chip));

    const locale =
      firstCalendar.dataset.locale ||
      chip.closest<HTMLElement>("[lang]")?.lang ||
      (typeof navigator !== "undefined" ? navigator.language : "en");

    const number = new Intl.NumberFormat(locale, { useGrouping: false });
    const digits = Array.from({ length: 10 }, (_, digit) => number.format(digit));
    const toLatin = (text: string): string =>
      Array.from(text, (ch) => {
        const digit = digits.indexOf(ch);
        return digit >= 0 ? String(digit) : /[0-9]/.test(ch) ? ch : "";
      }).join("");

    const order = new Intl.DateTimeFormat(locale, {
      calendar: "gregory",
      timeZone: "UTC",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
      .formatToParts(new Date(Date.UTC(2026, 10, 9)))
      .map(({ type }) => type)
      .filter((type): type is "day" | "month" | "year" => type === "day" || type === "month" || type === "year");

    const typedDate = (text: string): string | null => {
      const latin = toLatin(text);
      if (latin.length !== 8) return null;
      let used = 0;
      const parts: Record<string, string> = {};
      for (const part of order) {
        const len = part === "year" ? 4 : 2;
        parts[part] = latin.slice(used, used + len);
        used += len;
      }
      const typed = `${parts.year}-${parts.month}-${parts.day}`;
      const moment = new Date(`${typed}T00:00:00Z`);
      return !Number.isNaN(moment.getTime()) && moment.toISOString().slice(0, 10) === typed ? typed : null;
    };

    const message = popup.querySelector<HTMLElement>(".hdate-filter-message");
    const firstLabel = firstInput.getAttribute("aria-label") ?? "";
    const startLabel = chip.dataset.startLabel ?? firstLabel;
    const dates = new Intl.DateTimeFormat(locale, { calendar: "gregory", dateStyle: "medium" });
    const times = new Intl.DateTimeFormat(locale, { calendar: "gregory", dateStyle: "medium", timeStyle: "short" });

    const readNum = (val: string | undefined): number | null => {
      if (val === undefined || val === "") return null;
      const num = Number(val);
      return Number.isFinite(num) ? num : null;
    };

    let value: DateFilterRange = { gte: readNum(chip.dataset.gte), lte: readNum(chip.dataset.lte) };
    let date: string | null = null;
    let endDate: string | null = null;

    const optionOf = (listbox: HTMLElement, name: string): HTMLElement | null =>
      listbox.querySelector<HTMLElement>(`[data-value="${CSS.escape(name)}"]`);
    const chosen = (listbox: HTMLElement): string =>
      listbox.querySelector<HTMLElement>('.hoption[aria-selected="true"]')?.dataset.value ?? "";
    const word = (name: string): string =>
      (optionOf(conditions, name)?.querySelector(".hoption-label")?.textContent ?? "").trim();
    const choose = (listbox: HTMLElement, name: string): void => {
      optionOf(listbox, name)?.click();
    };

    const amountNumber = (): number | null => {
      const typed = amount.value.trim();
      const latin = toLatin(typed);
      if (!latin || latin.length !== Array.from(typed).length) return null;
      const count = Number(latin);
      const mult = SECONDS[chosen(units)] ?? 0;
      return count > 0 && mult > 0 && count * mult <= LONGEST ? count : null;
    };

    const isComplete = (): boolean => {
      const condition = chosen(conditions);
      if (condition === "last") return amountNumber() !== null;
      if (condition !== "between") return date !== null;
      return date !== null && endDate !== null && date <= endDate;
    };

    const draft = () => ({
      condition: chosen(conditions),
      amount: amount.value,
      unit: chosen(units),
      date,
      endDate,
    });
    let opened: ReturnType<typeof draft> | null = null;
    const untouched = (): boolean => {
      if (!opened) return false;
      const now = draft();
      return (
        opened.condition === now.condition &&
        opened.amount === now.amount &&
        opened.unit === now.unit &&
        opened.date === now.date &&
        opened.endDate === now.endDate
      );
    };

    const problem = (): "order" | "invalid" | null => {
      const condition = chosen(conditions);
      if (condition === "last") return null;
      for (const [index, [picker, field]] of ([
        [first, firstInput],
        [second, secondInput],
      ] as const).entries()) {
        if (picker.hidden || field.getAttribute("aria-invalid") !== "true") continue;
        const typed = typedDate(field.value.trim());
        const other = index === 0 ? endDate : date;
        const outOfOrder =
          condition === "between" && other !== null && typed !== null && (index === 0 ? typed > other : typed < other);
        return outOfOrder ? "order" : "invalid";
      }
      return null;
    };

    const refresh = (): void => {
      const condition = chosen(conditions);
      const between = condition === "between";
      lastRow.hidden = condition !== "last";
      datesRow.hidden = condition === "last";
      and.hidden = !between;
      second.hidden = !between;
      if (between ? startLabel : firstLabel) {
        firstInput.setAttribute("aria-label", between ? startLabel : firstLabel);
      }
      firstCalendar.dataset.min = FIRST_DAY;
      firstCalendar.dataset.max = (between && endDate) || LAST_DAY;
      secondCalendar.dataset.min = date ?? FIRST_DAY;
      secondCalendar.dataset.max = LAST_DAY;
      clear.hidden = value.gte === null && value.lte === null;
      if (isComplete()) apply.removeAttribute("aria-disabled");
      else apply.setAttribute("aria-disabled", "true");
      if (message) {
        const found = problem();
        const invalid = message.dataset.invalidMessage ?? "";
        const outOfOrder = message.dataset.orderMessage ?? invalid;
        const text = found === "order" ? outOfOrder : found === "invalid" ? invalid : "";
        if (message.textContent !== text) message.textContent = text;
      }
    };

    const description = (): string | null => {
      const { gte, lte } = value;
      if (gte === null && lte === null) return null;
      if (gte !== null && lte === null) {
        const formatted = dates.format(gte * 1000);
        const tpl = chip.dataset.afterTemplate;
        return tpl ? tpl.replace("{date}", formatted) : `${word("after")} ${formatted}`.trim();
      }
      if (gte === null && lte !== null) {
        const formatted = dates.format(lte * 1000);
        const tpl = chip.dataset.beforeTemplate;
        return tpl ? tpl.replace("{date}", formatted) : `${word("before")} ${formatted}`.trim();
      }
      if (gte === null || lte === null) return null;
      if (gte > lte) return `${dates.format(gte * 1000)} – ${dates.format(lte * 1000)}`;
      const partOfDay = dayOf(gte) === dayOf(lte) && !isOneWholeDay(gte, lte);
      return (partOfDay ? times : dates).formatRange(gte * 1000, lte * 1000);
    };

    const showValue = (): void => {
      chip.querySelector(".hfilter-chip-values")?.remove();
      const text = description();
      if (text !== null) {
        const values = doc.createElement("span");
        values.className = "hfilter-chip-values";
        const pill = doc.createElement("span");
        pill.className = "hfilter-chip-value";
        pill.textContent = text;
        values.append(pill);
        chip.append(values);
      }
    };

    const settle = (next: DateFilterRange): void => {
      value = next;
      showValue();
      if (popup.matches(":popover-open")) popup.hidePopover();
      chip.focus();
      chip.dispatchEvent(new CustomEvent<DateFilterRange>("harmo:date-filter", { bubbles: true, detail: { ...value } }));
    };

    const fill = (): void => {
      const { gte, lte } = value;
      const firstMoment = gte ?? lte;
      date = firstMoment === null ? null : dayOf(firstMoment);
      endDate = gte === null || lte === null ? null : dayOf(lte);
      amount.value = "";
      choose(units, "days");
      choose(
        conditions,
        gte === null && lte === null
          ? "last"
          : lte === null
            ? "after"
            : gte === null
              ? "before"
              : isOneWholeDay(gte, lte)
                ? "equal"
                : "between",
      );
      setDatePickerValue(first, date);
      setDatePickerValue(second, endDate);
      refresh();
      opened = draft();
    };

    const disabledObserver = new MutationObserver(() => {
      if (chip.disabled && popup.matches(":popover-open")) popup.hidePopover();
    });
    disabledObserver.observe(chip, { attributeFilter: ["disabled"] });
    disposer.observe(disabledObserver);

    disposer.listen(popup, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "open") fill();
    });
    disposer.listen(popup, "toggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "open") conditionSelect.focus();
    });

    disposer.listen(conditionPopup, "click", refresh);
    disposer.listen(unitPopup, "click", refresh);
    disposer.listen(amount, "input", refresh);
    disposer.listen(first, "harmo:date", (rawEvent) => {
      date = (rawEvent as CustomEvent<DatePickerChangeDetail>).detail.value;
      refresh();
    });
    disposer.listen(second, "harmo:date", (rawEvent) => {
      endDate = (rawEvent as CustomEvent<DatePickerChangeDetail>).detail.value;
      refresh();
    });

    const invalidObserver = new MutationObserver(refresh);
    invalidObserver.observe(firstInput, { attributeFilter: ["aria-invalid"] });
    invalidObserver.observe(secondInput, { attributeFilter: ["aria-invalid"] });
    disposer.observe(invalidObserver);

    const applied = (): void => {
      if (!isComplete()) return;
      if ((value.gte !== null || value.lte !== null) && untouched()) {
        settle(value);
        return;
      }
      const condition = chosen(conditions);
      if (condition === "last") {
        const now = new Date();
        const unit = chosen(units);
        const count = amountNumber() ?? 1;
        const gte =
          unit === "months"
            ? secondsOf(monthsBefore(now, count))
            : secondsOf(now) - count * (SECONDS[unit] ?? 86400);
        settle({ gte, lte: secondsOf(now) });
      } else if (condition === "equal" && date) {
        settle({ gte: startOfDay(date), lte: endOfDay(date) });
      } else if (condition === "between" && date && endDate) {
        settle({ gte: startOfDay(date), lte: endOfDay(endDate) });
      } else if (condition === "after" && date) {
        settle({ gte: startOfDay(date), lte: null });
      } else if (date) {
        settle({ gte: null, lte: endOfDay(date) });
      }
    };

    disposer.listen(chip, "harmo:filter-reset", () => {
      value = { gte: null, lte: null };
      showValue();
      if (popup.matches(":popover-open")) popup.hidePopover();
      chip.dispatchEvent(new CustomEvent<DateFilterRange>("harmo:date-filter", { bubbles: true, detail: { ...value } }));
    });

    disposer.listen(apply, "click", applied);
    disposer.listen(clear, "click", () => {
      conditionSelect.focus();
      value = { gte: null, lte: null };
      showValue();
      fill();
      chip.dispatchEvent(new CustomEvent<DateFilterRange>("harmo:date-filter", { bubbles: true, detail: { ...value } }));
    });

    disposer.listen(amount, "keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      applied();
    });

    disposer.listen(datesRow, "keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.matches(".hdate-picker > .hinput")) return;
      event.preventDefault();
      if (chosen(conditions) === "between" && first.contains(target)) return;
      applied();
    });

    showValue();
  }

  return disposer.dispose;
}
