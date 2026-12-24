import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundOtpInputs = new WeakSet<HTMLElement>();

function cleanCode(text: string, alphanumeric: boolean): string {
  const ascii = text
    .normalize("NFKC")
    .replace(/[٠-٩۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)),
    );
  return alphanumeric ? ascii.replace(/[^0-9a-z]/gi, "").toUpperCase() : ascii.replace(/\D/g, "");
}

function entryOf(
  field: HTMLInputElement,
  text: string,
  length: number,
  alphanumeric: boolean,
): { text: string; start: number; end: number } {
  const entered = cleanCode(text, alphanumeric);
  const { value } = field;
  const whole = entered.length >= length;
  const start = whole ? 0 : (field.selectionStart ?? value.length);
  const selected = whole ? value.length : (field.selectionEnd ?? value.length);
  const end = start === selected ? Math.min(value.length, start + entered.length) : selected;
  return { text: entered.slice(0, length - value.length + end - start), start, end };
}

function insertText(doc: Document, field: HTMLInputElement, text: string, start: number, end: number): void {
  field.setSelectionRange(start, end);
  if (typeof doc.execCommand === "function" && doc.execCommand("insertText", false, text)) return;
  field.setRangeText(text, start, end, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

export interface OtpCompleteDetail {
  value: string;
}

/**
 * Initializes `.hotp-input` elements inside `root`:
 * - activates visual slots (`data-ready`),
 * - cleans digits (or uppercase alphanumeric when `data-characters="alphanumeric"`),
 * - overwrites characters at the caret and handles paste & click/touch slot placement,
 * - dispatches `harmo:complete` (`{ value }`) when the full code is entered,
 *   and submits the enclosing form when `data-submit` is present.
 */
export function initOtpInput(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const host of queryAll<HTMLElement>(root, ".hotp-input")) {
    if (boundOtpInputs.has(host)) continue;
    const field = host.querySelector<HTMLInputElement>(".hinput");
    const slots = [...host.querySelectorAll<HTMLElement>(".hotp-input-slot")];
    if (!field || slots.length === 0) continue;

    boundOtpInputs.add(host);
    disposer.add(() => {
      boundOtpInputs.delete(host);
      host.removeAttribute("data-ready");
    });

    const length = field.maxLength > 0 ? field.maxLength : slots.length;
    const alphanumeric = host.dataset.characters === "alphanumeric";
    const autoSubmit = host.hasAttribute("data-submit") || Boolean(field.form?.hasAttribute("data-submit"));
    let pointer = "";
    let last = field.value;

    const show = (): void => {
      const { value } = field;
      const start = field.selectionStart ?? value.length;
      const end = field.selectionEnd ?? value.length;
      const focused = doc.activeElement === field;
      slots.forEach((slot, index) => {
        slot.textContent = value[index] ?? "";
        slot.toggleAttribute("data-filled", index < value.length);
        const active = start === end ? index === Math.min(start, length - 1) : index >= start && index < end;
        slot.toggleAttribute("data-active", focused && active);
      });
    };

    const changed = (): void => {
      const raw = field.value;
      const next = cleanCode(raw, alphanumeric).slice(0, length);
      if (next !== raw) {
        const caret = Math.min(next.length, cleanCode(raw.slice(0, field.selectionStart ?? 0), alphanumeric).length);
        field.value = next;
        field.setSelectionRange(caret, caret);
      }
      show();
      if (next.length === length && next !== last) {
        const event = new CustomEvent<OtpCompleteDetail>("harmo:complete", {
          bubbles: true,
          cancelable: true,
          detail: { value: next },
        });
        host.dispatchEvent(event);
        if (autoSubmit && !event.defaultPrevented) field.form?.requestSubmit();
      }
      last = next;
    };

    disposer.listen(field, "beforeinput", (event) => {
      if (event.inputType !== "insertText" || event.data === null || field.readOnly) return;
      const entry = entryOf(field, event.data, length, alphanumeric);
      if (entry.text === event.data && entry.start === field.selectionStart && entry.end === field.selectionEnd) return;
      event.preventDefault();
      if (entry.text) insertText(doc, field, entry.text, entry.start, entry.end);
    });

    disposer.listen(field, "keydown", (event) => {
      if (
        field.readOnly ||
        event.isComposing ||
        event.key.length !== 1 ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      if (field.value.length < length || field.selectionStart !== field.selectionEnd) return;
      event.preventDefault();
      const entry = entryOf(field, event.key, length, alphanumeric);
      if (entry.text) insertText(doc, field, entry.text, entry.start, entry.end);
    });

    disposer.listen(field, "paste", (event) => {
      const pasted = event.clipboardData?.getData("text");
      if (pasted === undefined || field.readOnly) return;
      event.preventDefault();
      const entry = entryOf(field, pasted, length, alphanumeric);
      if (entry.text) insertText(doc, field, entry.text, entry.start, entry.end);
    });

    disposer.listen(field, "input", (event) => {
      if ((event as InputEvent).isComposing) show();
      else changed();
    });
    disposer.listen(field, "compositionend", changed);
    for (const type of ["focus", "blur", "select", "keyup"] as const) {
      disposer.listen(field, type, show);
    }
    disposer.listen(doc, "selectionchange", () => {
      if (doc.activeElement === field) show();
    });

    const place = (x: number): void => {
      const distance = (box: DOMRect): number => Math.max(box.left - x, 0, x - box.right);
      const boxes = slots.map((slot) => slot.getBoundingClientRect());
      let best = 0;
      for (let i = 1; i < boxes.length; i += 1) {
        if (distance(boxes[i]!) < distance(boxes[best]!)) best = i;
      }
      const filled = field.value.length;
      if (best < filled) field.setSelectionRange(best, best + 1);
      else field.setSelectionRange(filled, filled);
      show();
    };

    disposer.listen(field, "pointerdown", (event) => {
      pointer = event.pointerType;
    });
    disposer.listen(field, "mousedown", (event) => {
      if (event.defaultPrevented || event.button !== 0 || pointer !== "mouse") return;
      event.preventDefault();
      field.focus();
      place(event.clientX);
    });
    disposer.listen(field, "click", (event) => {
      if (pointer && pointer !== "mouse") place(event.clientX);
      pointer = "";
    });

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== field.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          last = field.value;
          show();
        });
      },
      true,
    );

    host.setAttribute("data-ready", "");
    show();
  }

  return disposer.dispose;
}
