import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundCalendars = new WeakSet<HTMLElement>();

function dateOf(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

function addDays(iso: string, days: number): string {
  return isoOf(new Date(dateOf(iso).getTime() + days * 86400000));
}

function addMonths(iso: string, months: number): string {
  const date = dateOf(iso);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0));
  target.setUTCDate(Math.min(date.getUTCDate(), target.getUTCDate()));
  return isoOf(target);
}

function lastDayOf(month: string): string {
  const first = dateOf(`${month}-01`);
  return isoOf(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)));
}

function localTodayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface CalendarDateDetail {
  date: string;
}

/**
 * Programmatically updates the selected date and visible month on an
 * initialized `.hcalendar` element.
 */
export function setCalendarDate(calendar: HTMLElement, date: string | null): void {
  calendar.dispatchEvent(new CustomEvent<string | null>("harmo:calendar-show", { detail: date }));
}

/**
 * Initializes `.hcalendar` WAI-ARIA date grids inside `root`:
 * - Previous/Next month navigation and `aria-disabled` clamping to `data-min`/`data-max`,
 * - Arrow, Home, End, PageUp/PageDown (and Shift+PageUp/Down by year) keyboard navigation,
 * - Locale-aware titles, labels, and numerals via `Intl` (`data-locale` or `[lang]`),
 * - Listens to `harmo:calendar-show` and dispatches `harmo:date` (`{ date }`) on selection.
 */
export function initCalendar(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const calendar of queryAll<HTMLElement>(root, ".hcalendar")) {
    if (boundCalendars.has(calendar)) continue;
    const navButtons = calendar.querySelectorAll<HTMLButtonElement>(".hcalendar-header > .hbutton");
    const previous = navButtons[0];
    const next = navButtons[1];
    const title = calendar.querySelector<HTMLElement>(".hcalendar-title");
    const grid = calendar.querySelector<HTMLTableElement>(".hcalendar-grid");
    const tbody = grid?.tBodies[0];
    if (!previous || !next || !title || !grid || !tbody) continue;

    boundCalendars.add(calendar);
    disposer.add(() => boundCalendars.delete(calendar));

    const locale =
      calendar.dataset.locale ||
      calendar.closest<HTMLElement>("[lang]")?.lang ||
      (typeof navigator !== "undefined" ? navigator.language : "en");
    const today = calendar.dataset.today || localTodayIso();
    let min = calendar.dataset.min || "0100-01-01";
    let max = calendar.dataset.max || "9999-12-31";

    const fmtOpts: Intl.DateTimeFormatOptions = { calendar: "gregory", timeZone: "UTC" };
    const titleFormat = new Intl.DateTimeFormat(locale, { ...fmtOpts, month: "long", year: "numeric" });
    const dateFormat = new Intl.DateTimeFormat(locale, { ...fmtOpts, dateStyle: "full" });
    const numberFormat = new Intl.NumberFormat(locale, { useGrouping: false });
    const weekdayFormat = new Intl.DateTimeFormat(locale, { ...fmtOpts, weekday: "long" });

    const firstHeader = grid.querySelector<HTMLTableCellElement>("th");
    const weekdayNames = Array.from({ length: 7 }, (_, index) =>
      weekdayFormat.format(dateOf(addDays("2023-01-01", index))),
    );
    const detectedFirstDay = firstHeader?.abbr ? weekdayNames.indexOf(firstHeader.abbr) : -1;
    const firstDay = detectedFirstDay >= 0 ? detectedFirstDay : Number(calendar.dataset.firstDay ?? 0) % 7;

    let value: string | null =
      grid.querySelector<HTMLElement>('[aria-selected="true"] > [data-date]')?.dataset.date ?? null;
    const initialCellDate = grid.querySelector<HTMLElement>("[data-date]")?.dataset.date;
    let month = monthOf(initialCellDate ?? value ?? today);
    let cursor: string | null = null;

    const inRange = (date: string): boolean => date >= min && date <= max;
    const clamp = (date: string): string => (date < min ? min : date > max ? max : date);
    const exists = (date: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "0100-01-01";
    const showable = (date: string | null | undefined): date is string =>
      Boolean(date && monthOf(date) === month && inRange(date));
    const stepTo = (months: number): string => monthOf(addMonths(`${month}-01`, months));
    const blockedBack = (): boolean => month <= monthOf(min);
    const blockedOn = (): boolean => month >= monthOf(max);
    const dayNode = (date: string): HTMLButtonElement | null =>
      grid.querySelector<HTMLButtonElement>(`[data-date="${date}"]`);

    const setBlocked = (button: HTMLButtonElement, blocked: boolean): void => {
      if (blocked) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    };

    const render = (): void => {
      title.textContent = titleFormat.format(dateOf(`${month}-01`));
      setBlocked(previous, blockedBack());
      setBlocked(next, blockedOn());

      const first = dateOf(`${month}-01`);
      const blanks = (first.getUTCDay() - firstDay + 7) % 7;
      const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      const tabStop = [cursor, value, today, clamp(`${month}-01`)].find(showable) ?? null;

      const rows = Array.from({ length: 6 }, (_, week) => {
        const row = doc.createElement("tr");
        for (let weekday = 0; weekday < 7; weekday += 1) {
          const cell = row.insertCell();
          const day = week * 7 + weekday - blanks + 1;
          if (day < 1 || day > length) continue;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          if (date === value) cell.setAttribute("aria-selected", "true");
          const button = doc.createElement("button");
          button.className = "hcalendar-day";
          button.type = "button";
          button.tabIndex = date === tabStop ? 0 : -1;
          button.dataset.date = date;
          button.setAttribute("aria-label", dateFormat.format(dateOf(date)));
          if (date === today) button.setAttribute("aria-current", "date");
          button.disabled = !inRange(date);
          button.textContent = numberFormat.format(day);
          cell.append(button);
        }
        return row;
      });
      tbody.replaceChildren(...rows);
    };

    disposer.listen(previous, "click", () => {
      if (blockedBack()) return;
      month = stepTo(-1);
      render();
    });

    disposer.listen(next, "click", () => {
      if (blockedOn()) return;
      month = stepTo(1);
      render();
    });

    disposer.listen(grid, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const day = target?.closest<HTMLButtonElement>("[data-date]");
      if (!day || day.disabled || !day.dataset.date) return;
      value = cursor = day.dataset.date;
      const focused = doc.activeElement === day;
      render();
      if (focused) dayNode(value)?.focus();
      calendar.dispatchEvent(new CustomEvent<CalendarDateDetail>("harmo:date", { bubbles: true, detail: { date: value } }));
    });

    disposer.listen(grid, "keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const from = target?.dataset.date;
      if (!from) return;
      const forward = getComputedStyle(grid).direction === "rtl" ? -1 : 1;
      const weekday = (dateOf(from).getUTCDay() - firstDay + 7) % 7;
      const start = addDays(from, -weekday);
      const end = addDays(from, 6 - weekday);
      const targets: Record<string, string> = {
        ArrowRight: addDays(from, forward),
        ArrowLeft: addDays(from, -forward),
        ArrowDown: addDays(from, 7),
        ArrowUp: addDays(from, -7),
        Home: monthOf(start) === month ? start : `${month}-01`,
        End: monthOf(end) === month ? end : lastDayOf(month),
        PageUp: addMonths(from, event.shiftKey ? -12 : -1),
        PageDown: addMonths(from, event.shiftKey ? 12 : 1),
      };
      const dest = targets[event.key];
      if (!dest) return;
      event.preventDefault();
      if (!exists(dest)) return;
      cursor = clamp(dest);
      month = monthOf(cursor);
      render();
      dayNode(cursor)?.focus();
    });

    const allowedMonth = (shown: string): string =>
      shown < monthOf(min) ? monthOf(min) : shown > monthOf(max) ? monthOf(max) : shown;

    const show = (date: string | null): void => {
      min = calendar.dataset.min || "0100-01-01";
      max = calendar.dataset.max || "9999-12-31";
      value = date;
      month = allowedMonth(monthOf(date ?? today));
      cursor = null;
      render();
    };

    disposer.listen(calendar, "harmo:calendar-show", (rawEvent) => {
      const event = rawEvent as CustomEvent<string | null>;
      show(event.detail ?? null);
    });
  }

  return disposer.dispose;
}
