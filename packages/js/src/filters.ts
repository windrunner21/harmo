import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundFilters = new WeakSet<HTMLElement>();

const IN_FORCE = ".hfilter-chip-values:not(:empty)";
const CAN_TAKE_FOCUS = ".hfilter-chip:not(:disabled, [hidden])";

function focusFirstChip(doc: Document, scope: Element | null): void {
  if (!scope) return;
  for (const chip of scope.querySelectorAll<HTMLElement>(CAN_TAKE_FOCUS)) {
    chip.focus();
    if (doc.activeElement === chip) return;
  }
}

/**
 * Initializes `.hfilters` rows inside `root`:
 * - tracks active chips behind `.hfilters-more` and updates `.hfilters-count`
 *   (formatted with `data-locale` or `[lang]`),
 * - shows `.hfilters-reset` only while any filter is active,
 * - clicking `.hfilters-reset` dispatches `harmo:filter-reset` to every
 *   `.hfilter-chip`, closes `.hfilters-more`, and moves focus to the first chip.
 */
export function initFilters(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const row of queryAll<HTMLElement>(root, ".hfilters")) {
    if (boundFilters.has(row)) continue;
    boundFilters.add(row);
    disposer.add(() => boundFilters.delete(row));

    const more = row.querySelector<HTMLElement>(":scope > .hfilters-more");
    const count = row.querySelector<HTMLElement>(":scope > .hfilter-chip .hfilters-count");
    const reset = row.querySelector<HTMLElement>(":scope > .hfilters-reset");
    const locale = count?.dataset.locale ?? row.closest<HTMLElement>("[lang]")?.lang ?? undefined;
    const format = (num: number): string => (locale ? num.toLocaleString(locale) : String(num));

    const read = (): void => {
      const behind = more?.querySelectorAll(IN_FORCE).length ?? 0;
      if (count) {
        const text = format(behind);
        if (count.textContent !== text) count.textContent = text;
        count.hidden = behind === 0;
      }
      if (reset) {
        reset.hidden = row.querySelectorAll(IN_FORCE).length === 0;
      }
    };

    read();
    const observer = new MutationObserver(read);
    observer.observe(row, { childList: true, subtree: true });
    disposer.observe(observer);

    if (more) {
      disposer.listen(more, "toggle", (rawEvent) => {
        const event = rawEvent as ToggleEvent;
        if (event.newState === "open") focusFirstChip(doc, more);
      });
    }

    if (reset) {
      disposer.listen(reset, "click", () => {
        for (const chip of row.querySelectorAll<HTMLElement>(".hfilter-chip")) {
          chip.dispatchEvent(new CustomEvent("harmo:filter-reset", { bubbles: false }));
        }
        if (more?.matches(":popover-open")) more.hidePopover();
        focusFirstChip(doc, row);
      });
    }
  }

  return disposer.dispose;
}
