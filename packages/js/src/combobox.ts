import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundComboboxes = new WeakSet<HTMLInputElement>();

const CHECK_SVG = `<svg class="hoption-check" viewBox="5.845 5.87 14 14" aria-hidden="true" focusable="false"><path d="M11.4261 16.455C11.2261 16.455 11.0361 16.375 10.8961 16.235L8.06613 13.405C7.77613 13.115 7.77613 12.635 8.06613 12.345C8.35613 12.055 8.83613 12.055 9.12613 12.345L11.4261 14.645L16.5661 9.505C16.8561 9.215 17.3361 9.215 17.6261 9.505C17.9161 9.795 17.9161 10.275 17.6261 10.565L11.9561 16.235C11.8161 16.375 11.6261 16.455 11.4261 16.455Z" fill="currentColor" /></svg>`;
const REMOVE_BUTTON_HTML = `<button class="htag-remove" type="button" tabindex="-1"><svg class="hicon" width="24" height="24" viewBox="0 0 25 25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18.1183 18.5318L6.80463 7.21814" /><path d="M18.1183 7.21814L6.80463 18.5318" /></svg></button>`;

function cloneHtml<T extends Element>(doc: Document, html: string): T {
  const tpl = doc.createElement("template");
  tpl.innerHTML = html;
  return tpl.content.firstElementChild!.cloneNode(true) as T;
}

export interface ComboboxChangeDetail {
  value: string | null;
  values: string[];
  label: string;
}

/**
 * Programmatically selects an option by `data-value` (or `null` to clear) on an
 * initialized single-select `.hcombobox` input.
 */
export function setComboboxValue(input: HTMLInputElement, value: string | null): void {
  input.dispatchEvent(new CustomEvent<string | null>("harmo:combobox-set", { detail: value }));
}

/**
 * Initializes `.hcombobox` widgets inside `root` (single pick, `data-free-text`,
 * and `data-multiple` with `.htag-list` chips and hidden form inputs).
 *
 * Works alongside `initListbox()` via `harmo:highlight` and dispatches
 * `harmo:change` whenever the selected value(s) change.
 */
export function initCombobox(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const input of queryAll<HTMLInputElement>(root, '.hcombobox > input[role="combobox"]')) {
    if (boundComboboxes.has(input)) continue;
    const controlsId = input.getAttribute("aria-controls");
    const listbox = controlsId ? doc.getElementById(controlsId) : null;
    const popup = listbox?.closest<HTMLElement>(".hpopup") ?? null;
    const wrapper = input.closest<HTMLElement>(".hcombobox");
    if (!listbox || !popup || !wrapper) continue;

    boundComboboxes.add(input);
    disposer.add(() => boundComboboxes.delete(input));

    const freeText = input.hasAttribute("data-free-text");
    const multiple = wrapper.hasAttribute("data-multiple");
    const name = input.dataset.name ?? null;

    const hiddenInputs = (): HTMLInputElement[] => {
      const found: HTMLInputElement[] = [];
      for (
        let next = popup.nextElementSibling;
        next instanceof HTMLInputElement && next.type === "hidden" && (name === null || next.name === name);
        next = next.nextElementSibling
      ) {
        found.push(next);
      }
      return found;
    };

    const hidden = multiple || freeText ? null : (hiddenInputs()[0] ?? null);
    const options = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>(".hoption")];
    const groups = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>(".hoption-group")];

    const kept = new Set<HTMLElement>([...options(), ...groups()].filter((el) => el.hidden));
    const isKept = (option: HTMLElement): boolean => {
      const group = option.closest<HTMLElement>(".hoption-group");
      return kept.has(option) || (group !== null && kept.has(group));
    };
    const filtered = new WeakSet<HTMLElement>();

    const labelOf = (option: HTMLElement): string =>
      (option.querySelector(".hoption-label")?.textContent ?? option.textContent ?? "").trim();
    const searchTextOf = (option: HTMLElement): string =>
      [...option.querySelectorAll(".hoption-label, .hoption-description")]
        .map((part) => (part.textContent ?? "").trim())
        .concat(option.dataset.keywords ?? "")
        .join(" ")
        .toLowerCase();
    const chosen = (): HTMLElement | null => listbox.querySelector<HTMLElement>('.hoption[aria-selected="true"]');

    const emptyMessage = input.dataset.emptyLabel ?? "";
    const empty = listbox.nextElementSibling?.matches(".hlistbox-empty")
      ? (listbox.nextElementSibling as HTMLElement)
      : null;

    let typed = false;
    const query = (): string => (typed || multiple ? input.value : "");
    let following = false;

    let values: string[] = multiple ? hiddenInputs().map((field) => field.value) : [];
    const initial = { option: chosen(), text: input.value, values: [...values] };
    let pickedLabel = initial.option ? labelOf(initial.option) : "";

    const isOpen = (): boolean => popup.matches(":popover-open");
    const open = (): void => {
      if (!isOpen()) popup.showPopover();
    };
    const close = (): void => {
      if (isOpen()) popup.hidePopover();
    };

    const emitChange = (detail: ComboboxChangeDetail): void => {
      wrapper.dispatchEvent(new CustomEvent<ComboboxChangeDetail>("harmo:change", { bubbles: true, detail }));
    };

    const filter = (text: string): boolean => {
      const wanted = text.trim().toLowerCase();
      const hide = (element: HTMLElement, hiddenState: boolean): void => {
        element.hidden = hiddenState;
        if (hiddenState && !kept.has(element)) filtered.add(element);
        else filtered.delete(element);
      };
      for (const option of options()) hide(option, isKept(option) || !searchTextOf(option).includes(wanted));
      for (const group of groups()) hide(group, kept.has(group) || !group.querySelector(".hoption:not([hidden])"));
      const none = options().every((option) => option.hidden);
      if (empty) empty.textContent = none ? emptyMessage : "";
      return !none || empty !== null;
    };

    const highlight = (option: HTMLElement | null): void => {
      listbox.dispatchEvent(new CustomEvent("harmo:highlight", { detail: option }));
    };
    const highlightFirst = (): void => {
      highlight(freeText ? null : listbox.querySelector<HTMLElement>('.hoption:not([aria-disabled="true"], [hidden])'));
    };

    const choose = (option: HTMLElement | null, notify = true): void => {
      const previous = chosen();
      const changed = previous !== option;
      if (changed) {
        previous?.setAttribute("aria-selected", "false");
        option?.setAttribute("aria-selected", "true");
        if (option) option.append(listbox.querySelector(".hoption-check") ?? cloneHtml(doc, CHECK_SVG));
        else listbox.querySelector(".hoption-check")?.remove();
      }
      pickedLabel = option ? labelOf(option) : "";
      const val = option?.dataset.value ?? (option ? pickedLabel : null);
      if (hidden) hidden.value = val ?? "";
      if (changed && notify) {
        emitChange({ value: val, values: val !== null ? [val] : [], label: pickedLabel });
      }
    };

    const valueOf = (option: HTMLElement): string => option.dataset.value ?? labelOf(option);
    const optionOf = (value: string): HTMLElement | undefined => options().find((option) => valueOf(option) === value);
    const labelFor = (value: string): string => {
      const option = optionOf(value);
      return option ? labelOf(option) : value;
    };

    const tags = multiple ? wrapper.querySelector<HTMLElement>(":scope > .htag-list") : null;
    const moreItem = tags?.querySelector<HTMLElement>(":scope > .htag-list-more") ?? null;
    const removeButtons = (): HTMLButtonElement[] => [
      ...wrapper.querySelectorAll<HTMLButtonElement>(":scope > .htag-list > li > .htag > .htag-remove"),
    ];
    const required = multiple && input.getAttribute("aria-required") === "true";
    const canRemove = (): boolean => !input.disabled && !input.readOnly;
    const isDisabled = (): boolean => input.matches(":disabled");

    const hiddenField = (value: string): HTMLInputElement => {
      const field = doc.createElement("input");
      field.type = "hidden";
      if (name) field.name = name;
      field.value = value;
      field.disabled = input.disabled;
      const formAttr = input.getAttribute("form");
      if (formAttr) field.setAttribute("form", formAttr);
      return field;
    };

    const towardStart = (): string => (getComputedStyle(wrapper).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
    const towardEnd = (): string => (towardStart() === "ArrowLeft" ? "ArrowRight" : "ArrowLeft");

    const render = (): void => {
      if (tags) {
        for (const item of [...tags.children]) {
          if (item !== moreItem) item.remove();
        }
        for (const value of values) {
          const label = labelFor(value);
          const tag = doc.createElement("span");
          tag.className = "htag";
          const button = cloneHtml<HTMLButtonElement>(doc, REMOVE_BUTTON_HTML);
          button.setAttribute("aria-label", (input.dataset.removeLabel ?? "{label}").replace("{label}", label));
          button.disabled = !canRemove();
          tag.append(label, button);
          const item = doc.createElement("li");
          item.append(tag);
          tags.insertBefore(item, moreItem);
        }
      }
      for (const field of hiddenInputs()) field.remove();
      if (name) {
        let after: Element = popup;
        for (const value of values) {
          const field = hiddenField(value);
          after.after(field);
          after = field;
        }
      }
      for (const option of options()) option.setAttribute("aria-selected", String(values.includes(valueOf(option))));
      if (required) input.required = values.length === 0;
    };

    const setValues = (next: string[], notify = true): void => {
      values = next;
      render();
      if (notify) {
        emitChange({ value: next[0] ?? null, values: [...next], label: next.map(labelFor).join(", ") });
      }
    };

    const optionNamed = (text: string): HTMLElement | undefined => {
      const wanted = text.trim().toLowerCase();
      if (!wanted) return undefined;
      return options().find(
        (option) =>
          option.getAttribute("aria-disabled") !== "true" &&
          !isKept(option) &&
          labelOf(option).toLowerCase() === wanted,
      );
    };

    const resolve = (text: string): string | null => {
      const wanted = text.trim();
      if (!wanted) return null;
      const named = optionNamed(wanted);
      return named ? valueOf(named) : freeText ? wanted : null;
    };

    const addTyped = (texts: string[]): boolean => {
      const next = [...values];
      for (const text of texts) {
        const value = resolve(text);
        if (value !== null && !next.includes(value)) next.push(value);
      }
      if (next.length !== values.length) setValues(next);
      return texts.some((text) => resolve(text) !== null);
    };

    const remove = (index: number, { towardPrevious = false } = {}): void => {
      if (index < 0 || index >= values.length) return;
      const buttons = removeButtons();
      const focused = buttons[index] === doc.activeElement;
      setValues(values.filter((_, other) => other !== index));
      if (!focused) return;
      const after = removeButtons();
      const next = towardPrevious ? (after[index - 1] ?? after[index]) : after[index];
      (next ?? input).focus();
    };

    disposer.listen(
      popup,
      "beforetoggle",
      (rawEvent) => {
        const event = rawEvent as ToggleEvent;
        if (event.target !== popup) return;
        if (event.newState === "open" && (input.readOnly || isDisabled() || !filter(query()))) {
          event.preventDefault();
          return;
        }
        input.setAttribute("aria-expanded", String(event.newState === "open"));
      },
      { capture: true },
    );

    disposer.listen(popup, "mousedown", (event) => event.preventDefault());

    const enter = (composing: boolean): void => {
      typed = true;
      let added = false;
      if (multiple && freeText && !composing && input.value.includes(",")) {
        const parts = input.value.split(",");
        input.value = (parts.pop() ?? "").trimStart();
        added = addTyped(parts);
      }
      following = !(added && !input.value.trim());
      if (!filter(input.value) || !following) {
        close();
        return;
      }
      open();
      highlightFirst();
    };

    disposer.listen(input, "input", (event) => enter((event as InputEvent).isComposing));
    if (multiple && freeText) {
      disposer.listen(input, "compositionend", () => enter(false));
    }
    disposer.listen(input, "click", open);

    disposer.listen(listbox, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (multiple || !option || option.getAttribute("aria-disabled") === "true" || event.defaultPrevented) return;
      typed = false;
      following = false;
      const label = labelOf(option);
      input.value = label;
      if (freeText) {
        emitChange({ value: label, values: [label], label });
        return;
      }
      pickedLabel = label;
      const val = option.dataset.value ?? label;
      if (hidden) hidden.value = val;
      emitChange({ value: val, values: [val], label });
    });

    const listObserver = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement)) continue;
          for (const element of [node, ...node.querySelectorAll<HTMLElement>(".hoption, .hoption-group")]) {
            if (element.hidden && !filtered.has(element) && element.matches(".hoption, .hoption-group")) {
              kept.add(element);
            }
          }
        }
      }
      const followed = following && doc.activeElement === input;
      if (!isOpen() && !followed) return;
      if (!filter(query())) close();
      else if (!isOpen()) {
        open();
        highlightFirst();
      } else if (!listbox.querySelector(".hoption[data-active]:not([hidden])")) {
        highlightFirst();
      }
    });
    listObserver.observe(listbox, { childList: true, subtree: true });
    disposer.observe(listObserver);

    disposer.listen(popup, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (!multiple || !option || option.getAttribute("aria-disabled") === "true" || event.defaultPrevented) return;
      const value = valueOf(option);
      setValues(
        option.getAttribute("aria-selected") === "true"
          ? values.includes(value)
            ? values
            : [...values, value]
          : values.filter((other) => other !== value),
      );
      input.value = "";
      filter("");
    });

    const settle = (): void => {
      typed = false;
      if (input.readOnly) {
        if (multiple) input.value = "";
        else if (!freeText) input.value = pickedLabel;
        return;
      }
      if (multiple) {
        if (input.value.trim()) addTyped([input.value]);
        input.value = "";
        return;
      }
      if (freeText) return;
      if (!input.value.trim()) {
        choose(null);
        input.value = "";
        return;
      }
      const named = optionNamed(input.value);
      if (named) choose(named);
      input.value = pickedLabel;
    };

    disposer.listen(wrapper, "keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLButtonElement>(".htag-remove") ?? null;
      if (button) {
        const buttons = removeButtons();
        const index = buttons.indexOf(button);
        if (event.key === towardStart()) buttons[Math.max(index - 1, 0)]?.focus();
        else if (event.key === towardEnd()) (buttons[index + 1] ?? input).focus();
        else if (event.key === "Backspace") remove(index, { towardPrevious: true });
        else if (event.key === "Delete") remove(index);
        else if (event.key === "Escape") input.focus();
        else return;
        event.preventDefault();
        return;
      }
      if (event.target !== input) return;

      if (multiple && input.value === "" && values.length > 0 && canRemove()) {
        if (event.key === "Backspace" && !event.repeat) {
          event.preventDefault();
          setValues(values.slice(0, -1));
          return;
        }
        if (event.key === towardStart()) {
          event.preventDefault();
          removeButtons().at(-1)?.focus();
          return;
        }
      }

      if (event.key === "Escape") {
        following = false;
        if (isOpen()) {
          event.preventDefault();
          close();
        } else if (input.value !== "" && !input.readOnly) {
          event.preventDefault();
          typed = false;
          input.value = "";
          if (!freeText && !multiple) choose(null);
        }
        return;
      }

      if (event.key !== "Enter" || event.defaultPrevented) return;
      if (multiple) {
        if (input.value.trim()) {
          event.preventDefault();
          if (addTyped([input.value])) {
            following = false;
            input.value = "";
            close();
          }
        } else if (isOpen()) {
          event.preventDefault();
          following = false;
          close();
        }
        return;
      }
      if (isOpen()) {
        following = false;
        if (!freeText) event.preventDefault();
        close();
        return;
      }
      following = false;
      if (!freeText && typed) {
        if (input.readOnly || (input.value.trim() && !optionNamed(input.value))) event.preventDefault();
        settle();
      }
    });

    if (multiple) {
      disposer.listen(wrapper, "mousedown", (event) => {
        if (event.target !== input) event.preventDefault();
      });
      disposer.listen(wrapper, "click", (event) => {
        if (isDisabled() || event.target === input) return;
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest<HTMLButtonElement>(".htag-remove");
        if (button) {
          remove(removeButtons().indexOf(button));
          return;
        }
        input.focus();
        open();
      });
    }

    disposer.listen(input, "blur", () => {
      following = false;
      close();
      settle();
    });

    disposer.listen(input, "harmo:combobox-set", (rawEvent) => {
      if (multiple || freeText) return;
      const wanted = (rawEvent as CustomEvent<string | null>).detail;
      const option = wanted ? options().find((candidate) => candidate.dataset.value === wanted) ?? null : null;
      choose(option);
      if (!typed) input.value = option ? labelOf(option) : "";
    });

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== input.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          typed = false;
          following = false;
          if (multiple) setValues([...initial.values], false);
          else if (!freeText) choose(initial.option, false);
          input.value = initial.text;
        });
      },
      true,
    );

    const disabledObserver = new MutationObserver(() => {
      if (multiple) render();
      else if (hidden) hidden.disabled = input.disabled;
    });
    disabledObserver.observe(input, { attributeFilter: ["disabled", "readonly"] });
    disposer.observe(disabledObserver);
  }

  return disposer.dispose;
}
