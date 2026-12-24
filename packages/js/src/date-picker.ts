import { setCalendarDate } from "./calendar.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundDatePickers = new WeakSet<HTMLElement>();

type DatePartName = "day" | "month" | "year";

interface TypedDateHelper {
  digitsIn: (text: string) => number;
  mask: (text: string) => string;
  format: (date: string) => string;
  parse: (text: string) => string | null;
  caretAfter: (text: string, count: number) => number;
}

function typedDateOf(locale: string): TypedDateHelper {
  const lengths: Record<DatePartName, number> = { day: 2, month: 2, year: 4 };
  const parts = new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(Date.UTC(2026, 10, 9)));

  const order = parts
    .map(({ type }) => type)
    .filter((type): type is DatePartName => type === "day" || type === "month" || type === "year");
  const firstIdx = parts.findIndex(({ type }) => type === "day" || type === "month" || type === "year");
  const separator = parts[firstIdx + 1]?.value ?? "/";
  const number = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits = Array.from({ length: 10 }, (_, digit) => number.format(digit));

  const toLatin = (text: string): string =>
    Array.from(text)
      .map((ch) => {
        const digit = digits.indexOf(ch);
        return digit >= 0 ? String(digit) : /[0-9]/.test(ch) ? ch : "";
      })
      .join("");

  const toLocal = (latin: string): string => Array.from(latin, (digit) => digits[Number(digit)] ?? digit).join("");

  const split = (latin: string): [DatePartName, string][] => {
    let used = 0;
    return order.map((part) => {
      const piece = latin.slice(used, used + lengths[part]);
      used += lengths[part];
      return [part, piece];
    });
  };

  const digitsIn = (text: string): number => toLatin(text).length;

  return {
    digitsIn,
    mask: (text) =>
      split(toLatin(text).slice(0, 8))
        .filter(([, piece]) => piece)
        .map(([, piece]) => toLocal(piece))
        .join(separator),
    format: (date) => {
      const [year = "", month = "", day = ""] = date.split("-");
      const map: Record<DatePartName, string> = { day, month, year };
      return order.map((part) => toLocal(map[part])).join(separator);
    },
    parse: (text) => {
      const latin = toLatin(text);
      if (latin.length !== 8) return null;
      const entries = Object.fromEntries(split(latin)) as Record<DatePartName, string>;
      return `${entries.year}-${entries.month}-${entries.day}`;
    },
    caretAfter: (text, count) => {
      if (count === 0) return 0;
      let seen = 0;
      let offset = 0;
      for (const ch of text) {
        offset += ch.length;
        if (digitsIn(ch)) seen += 1;
        if (seen === count) return offset;
      }
      return text.length;
    },
  };
}

function isValidIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "0100-01-01") return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export interface DatePickerChangeDetail {
  value: string | null;
}

/**
 * Programmatically sets the ISO date (`"YYYY-MM-DD"` or `null`) on an
 * initialized `.hdate-picker`.
 */
export function setDatePickerValue(picker: HTMLElement, value: string | null): void {
  picker.dispatchEvent(new CustomEvent<string | null>("harmo:date-picker-set", { detail: value }));
}

/**
 * Initializes `.hdate-picker` elements inside `root`:
 * - masks typed digits in the locale's date order and separator,
 * - validates against calendar `data-min` / `data-max` on blur or Enter,
 * - syncs its Calendar popup (`harmo:calendar-show`) and hidden `<input>`,
 * - closes on day pick, focusout, or when disabled/readOnly,
 * - handles form reset and dispatches `harmo:date` (`{ value }`).
 */
export function initDatePicker(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const picker of queryAll<HTMLElement>(root, ".hdate-picker:not([data-no-script])")) {
    if (boundDatePickers.has(picker)) continue;
    const input = picker.querySelector<HTMLInputElement>(".hinput");
    const button = picker.querySelector<HTMLButtonElement>(".hbutton");
    const targetId = button?.getAttribute("popovertarget");
    const popup = targetId ? doc.getElementById(targetId) : null;
    const calendar = popup?.querySelector<HTMLElement>(".hcalendar") ?? null;
    if (!input || !button || !popup || !calendar) continue;

    boundDatePickers.add(picker);
    disposer.add(() => boundDatePickers.delete(picker));

    const hidden = picker.querySelector<HTMLInputElement>('input[type="hidden"]');
    const error = picker.closest(".hfield")?.querySelector<HTMLElement>(".herror") ?? null;
    const errorMessage = picker.dataset.errorMessage ?? "";
    const locale =
      calendar.dataset.locale ||
      picker.closest<HTMLElement>("[lang]")?.lang ||
      (typeof navigator !== "undefined" ? navigator.language : "en");
    const typing = typedDateOf(locale);

    const written = (date: string | null): string => (date ? typing.format(date) : "");
    const shownDate = (): string | null => {
      const parsed = typing.parse(input.value.trim());
      return isValidIsoDate(parsed) ? parsed : null;
    };

    let current: string | null = hidden ? hidden.value || null : shownDate();
    const initial = current;

    const setInvalid = (invalid: boolean): void => {
      if (invalid) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
      if (!error || !errorMessage) return;
      if (invalid) {
        error.textContent = errorMessage;
        error.hidden = false;
      } else if (error.textContent) {
        error.hidden = true;
        const animations = typeof error.getAnimations === "function" ? error.getAnimations() : [];
        if (animations.length === 0) {
          error.textContent = "";
          error.hidden = false;
        } else {
          Promise.all(animations.map((animation) => animation.finished)).then(
            () => {
              if (error.hidden) {
                error.textContent = "";
                error.hidden = false;
              }
            },
            () => {},
          );
        }
      }
    };

    const settle = (next: string | null): void => {
      current = next;
      if (hidden) hidden.value = next ?? "";
      picker.dispatchEvent(new CustomEvent<DatePickerChangeDetail>("harmo:date", { bubbles: true, detail: { value: next } }));
    };

    const commit = (): void => {
      const typed = input.value.trim();
      if (!typed) {
        setInvalid(false);
        settle(null);
        return;
      }
      if (typed === written(current)) return;
      const parsed = typing.parse(typed);
      const { min, max } = calendar.dataset;
      if (isValidIsoDate(parsed) && (!min || parsed >= min) && (!max || parsed <= max)) {
        input.value = written(parsed);
        setInvalid(false);
        settle(parsed);
      } else {
        setInvalid(true);
        settle(null);
      }
    };

    const mask = (): void => {
      const position = typing.digitsIn(input.value.slice(0, input.selectionStart ?? input.value.length));
      const masked = typing.mask(input.value);
      input.value = masked;
      const caret = typing.caretAfter(masked, position);
      input.setSelectionRange(caret, caret);
    };

    disposer.listen(input, "input", (event) => {
      if (!(event as InputEvent).isComposing) mask();
    });
    disposer.listen(input, "compositionend", mask);
    disposer.listen(input, "blur", commit);
    disposer.listen(input, "keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== "Enter" || input.value.trim() === written(current)) return;
      event.preventDefault();
      commit();
    });

    disposer.listen(popup, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "open") setCalendarDate(calendar, current);
    });
    disposer.listen(popup, "toggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "open") {
        popup.querySelector<HTMLElement>('.hcalendar-day[tabindex="0"]')?.focus();
      }
    });
    disposer.listen(popup, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const day = target?.closest<HTMLButtonElement>("[data-date]");
      if (!day || day.disabled || input.disabled || input.readOnly || !day.dataset.date) return;
      const next = day.dataset.date;
      input.value = written(next);
      setInvalid(false);
      settle(next);
      popup.hidePopover();
      button.focus();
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

    const attrObserver = new MutationObserver(() => {
      if ((input.disabled || input.readOnly) && popup.matches(":popover-open")) popup.hidePopover();
    });
    attrObserver.observe(input, { attributeFilter: ["disabled", "readonly"] });
    disposer.observe(attrObserver);

    disposer.listen(picker, "harmo:date-picker-set", (rawEvent) => {
      const event = rawEvent as CustomEvent<string | null>;
      const next = event.detail ?? null;
      settle(next);
      input.value = written(next);
      setInvalid(false);
    });

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== input.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          settle(initial);
          input.value = written(initial);
          setInvalid(false);
        });
      },
      true,
    );
  }

  return disposer.dispose;
}
