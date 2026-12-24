import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundSelects = new WeakSet<HTMLElement>();

const CHECK_SVG = `<svg class="hoption-check" viewBox="5.845 5.87 14 14" aria-hidden="true" focusable="false"><path d="M11.4261 16.455C11.2261 16.455 11.0361 16.375 10.8961 16.235L8.06613 13.405C7.77613 13.115 7.77613 12.635 8.06613 12.345C8.35613 12.055 8.83613 12.055 9.12613 12.345L11.4261 14.645L16.5661 9.505C16.8561 9.215 17.3361 9.215 17.6261 9.505C17.9161 9.795 17.9161 10.275 17.6261 10.565L11.9561 16.235C11.8161 16.375 11.6261 16.455 11.4261 16.455Z" fill="currentColor" /></svg>`;

export interface SelectChangeDetail {
  values: string[];
  labels: string[];
}

function createCheckMark(doc: Document): Element {
  const tpl = doc.createElement("template");
  tpl.innerHTML = CHECK_SVG;
  return tpl.content.firstElementChild!.cloneNode(true) as Element;
}

/**
 * Programmatically sets the selected option(s) on a `.hselect` trigger.
 */
export function setSelectValue(trigger: HTMLElement, value: string | string[] | null): void {
  const values = value === null ? [] : Array.isArray(value) ? value : [value];
  trigger.dispatchEvent(new CustomEvent("harmo:select-set", { detail: values }));
}

/**
 * Initializes `.hselect[popovertarget]` inside `root`:
 * - hides progressive-enhancement `.hselect-fallback` `<select>` wrappers and keeps them in sync,
 * - mirrors selected option labels into `.hselect-value`,
 * - handles form reset and `disabled` sync,
 * - dispatches `harmo:select` with `{ values, labels }` when selection changes.
 */
export function initSelect(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const fallback of queryAll<HTMLElement>(root, ".hselect-fallback")) {
    fallback.hidden = true;
    const nativeSelect = fallback.querySelector<HTMLSelectElement>(":scope > select");
    if (nativeSelect) nativeSelect.required = false;
  }

  for (const trigger of queryAll<HTMLButtonElement>(root, ".hselect[popovertarget]:not(.hphone-input-country)")) {
    if (boundSelects.has(trigger)) continue;
    const popupId = trigger.getAttribute("popovertarget");
    const popup = popupId ? doc.getElementById(popupId) : null;
    const listbox = popup?.querySelector<HTMLElement>(".hlistbox") ?? null;
    const valueEl = trigger.querySelector<HTMLElement>(".hselect-value");
    if (!popup || !listbox || !valueEl) continue;

    boundSelects.add(trigger);
    disposer.add(() => boundSelects.delete(trigger));

    const multiple = listbox.getAttribute("aria-multiselectable") === "true";
    const placeholder =
      valueEl.dataset.placeholderText ?? (valueEl.hasAttribute("data-placeholder") ? (valueEl.textContent ?? "") : "");
    const fallback = trigger.previousElementSibling?.matches(".hselect-fallback")
      ? trigger.previousElementSibling.querySelector<HTMLSelectElement>(":scope > select")
      : null;

    const options = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>(".hoption")];
    const chosen = (): HTMLElement[] => options().filter((option) => option.getAttribute("aria-selected") === "true");
    const valuesOf = (list: HTMLElement[]): string =>
      list.map((option) => option.dataset.value ?? option.id).join("\n");
    const initial = chosen();

    const choose = (picked: HTMLElement[]): void => {
      for (const option of options()) option.setAttribute("aria-selected", String(picked.includes(option)));
      if (multiple || !picked[0]) return;
      picked[0].append(listbox.querySelector(".hoption-check") ?? createCheckMark(doc));
    };

    const sent = (): HTMLElement[] => {
      if (!fallback) return [];
      const values = [...fallback.selectedOptions]
        .filter((option) => !(option.disabled && option.value === ""))
        .map((option) => option.value);
      return options().filter((option) => option.dataset.value !== undefined && values.includes(option.dataset.value));
    };

    const adopting = Boolean(fallback && valuesOf(sent()) !== valuesOf(initial));
    if (adopting) choose(sent());
    let held = valuesOf(chosen());

    const sync = (): void => {
      const picked = chosen();
      const labels = picked.map((option) => (option.querySelector(".hoption-label")?.textContent ?? "").trim());
      const values = picked.map((option) => option.dataset.value ?? option.id);
      valueEl.textContent = labels.length ? labels.join(", ") : placeholder;
      valueEl.toggleAttribute("data-placeholder", labels.length === 0);
      const changed = valuesOf(picked) !== held;
      held = valuesOf(picked);

      if (fallback) {
        const formValues = picked.map((option) => option.dataset.value ?? "");
        if (multiple) {
          for (const option of fallback.options) option.selected = formValues.includes(option.value);
        } else {
          fallback.value = formValues[0] ?? "";
        }
        fallback.disabled = trigger.disabled;
      }

      if (changed) {
        trigger.dispatchEvent(
          new CustomEvent<SelectChangeDetail>("harmo:select", {
            bubbles: true,
            detail: { values, labels },
          }),
        );
      }
    };

    if (adopting) sync();

    disposer.listen(listbox, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (!option || option.getAttribute("aria-disabled") === "true") return;
      sync();
    });

    disposer.listen(trigger, "harmo:select-set", (rawEvent) => {
      const wanted = (rawEvent as CustomEvent<string[]>).detail ?? [];
      const picked = options().filter((option) => {
        const key = option.dataset.value ?? option.id;
        return wanted.includes(key);
      });
      choose(multiple ? picked : picked.slice(0, 1));
      sync();
    });

    if (trigger.form) {
      disposer.listen(trigger.form, "reset", (event) => {
        setTimeout(() => {
          if (event.defaultPrevented) return;
          choose(fallback ? sent() : initial);
          sync();
        });
      });
    }

    if (fallback) {
      const observer = new MutationObserver(sync);
      observer.observe(trigger, { attributeFilter: ["disabled"] });
      disposer.observe(observer);
    }
  }

  return disposer.dispose;
}
