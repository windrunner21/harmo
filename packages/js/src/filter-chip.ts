import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundFilterChips = new WeakSet<HTMLButtonElement>();

export interface FilterChipDetail {
  values: string[];
  labels: string[];
}

function createPill(doc: Document, text: string): HTMLSpanElement {
  const value = doc.createElement("span");
  value.className = "hfilter-chip-value";
  value.textContent = text;
  return value;
}

function createClearFooter(doc: Document, label: string): HTMLDivElement {
  const footer = doc.createElement("div");
  footer.className = "hlistbox-footer";
  const button = doc.createElement("button");
  button.className = "hbutton";
  button.dataset.variant = "tertiary";
  button.type = "button";
  const span = doc.createElement("span");
  span.className = "hbutton-label";
  span.textContent = label;
  button.append(span);
  footer.append(button);
  return footer;
}

/**
 * Initializes `.hfilter-chip[popovertarget]:not([aria-haspopup="dialog"])`
 * inside `root`:
 * - renders selected listbox values (up to `data-max-values`, default 2; overflow
 *   formatted via `data-count-label` with `{count}` placeholder),
 * - manages `.hlistbox-footer` clear button (uses existing footer in markup or
 *   creates one when `data-clear-label` is set on the chip),
 * - handles text-filter popups (`Enter` or `[data-apply]`),
 * - resets on `harmo:filter-reset` (dispatched by `initFilters`),
 * - dispatches `harmo:filter` (`{ values, labels }`) on change.
 */
export function initFilterChip(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const chip of queryAll<HTMLButtonElement>(root, '.hfilter-chip[popovertarget]:not([aria-haspopup="dialog"])')) {
    if (boundFilterChips.has(chip)) continue;
    const targetId = chip.getAttribute("popovertarget");
    const popup = targetId ? doc.getElementById(targetId) : null;
    if (!popup) continue;

    boundFilterChips.add(chip);
    disposer.add(() => boundFilterChips.delete(chip));

    const listbox = popup.querySelector<HTMLElement>(".hlistbox");
    const input = popup.querySelector<HTMLInputElement>("input:not(.hlistbox-search-input)");
    const maxValues = Math.max(1, Number(chip.dataset.maxValues) || 2);
    const countTemplate = chip.dataset.countLabel ?? "{count}";

    const disabledObserver = new MutationObserver(() => {
      if (chip.disabled && popup.matches(":popover-open")) popup.hidePopover();
    });
    disabledObserver.observe(chip, { attributeFilter: ["disabled"] });
    disposer.observe(disabledObserver);

    const show = (labels: string[], values: string[], notify = true): void => {
      let container = chip.querySelector<HTMLElement>(".hfilter-chip-values");
      if (!container) {
        container = doc.createElement("span");
        container.className = "hfilter-chip-values";
        chip.append(container);
      }
      const shown =
        labels.length > maxValues ? [countTemplate.replace("{count}", String(labels.length))] : labels;
      container.replaceChildren(...shown.map((text) => createPill(doc, text)));
      if (notify) {
        chip.dispatchEvent(new CustomEvent<FilterChipDetail>("harmo:filter", { bubbles: true, detail: { values, labels } }));
      }
    };

    if (listbox) {
      const existingFooter = popup.querySelector<HTMLElement>(".hlistbox-footer");
      const clearLabel = chip.dataset.clearLabel;
      const footer = existingFooter ?? (clearLabel ? createClearFooter(doc, clearLabel) : null);

      const syncFooter = (count: number): void => {
        if (!footer) return;
        if (count > 0) {
          if (!footer.isConnected) popup.append(footer);
        } else {
          if (footer.contains(doc.activeElement)) {
            (popup.querySelector<HTMLElement>(".hlistbox-search-input") ?? listbox).focus();
          }
          footer.remove();
        }
      };

      const readSelected = (): { labels: string[]; values: string[] } => {
        const selected = [...listbox.querySelectorAll<HTMLElement>('.hoption[aria-selected="true"]')];
        const labels = selected.map(
          (option) => (option.querySelector(".hoption-label")?.textContent ?? option.textContent ?? "").trim(),
        );
        const values = selected.map((option, index) => option.dataset.value ?? labels[index] ?? "");
        return { labels, values };
      };

      disposer.listen(popup, "click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest(".hlistbox-footer .hbutton")) {
          for (const option of listbox.querySelectorAll<HTMLElement>('.hoption[aria-selected="true"]')) {
            option.setAttribute("aria-selected", "false");
          }
        } else {
          const option = target?.closest<HTMLElement>(".hoption");
          if (!option || option.getAttribute("aria-disabled") === "true" || event.defaultPrevented) return;
        }
        const { labels, values } = readSelected();
        show(labels, values);
        syncFooter(labels.length);
      });

      disposer.listen(chip, "harmo:filter-reset", () => {
        for (const option of listbox.querySelectorAll<HTMLElement>('.hoption[aria-selected="true"]')) {
          option.setAttribute("aria-selected", "false");
        }
        footer?.remove();
        show([], []);
        if (popup.matches(":popover-open")) popup.hidePopover();
      });

      syncFooter(readSelected().labels.length);
    } else if (input) {
      const apply = (): void => {
        const text = input.value.trim();
        show(text ? [text] : [], text ? [text] : []);
        if (popup.matches(":popover-open")) popup.hidePopover();
      };

      const applyButton = popup.querySelector<HTMLElement>("[data-apply]");
      if (applyButton) disposer.listen(applyButton, "click", apply);

      disposer.listen(input, "keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        apply();
      });

      disposer.listen(chip, "harmo:filter-reset", () => {
        input.value = "";
        show([], []);
        if (popup.matches(":popover-open")) popup.hidePopover();
      });
    }
  }

  return disposer.dispose;
}
