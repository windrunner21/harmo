import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundSearches = new WeakSet<HTMLElement>();

/**
 * Initializes `.hsearch` inside `root`: clear-button visibility, Escape to clear,
 * disabled/readonly sync, and form reset handling.
 */
export function initSearch(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  const empty = (input: HTMLInputElement): void => {
    if (input.readOnly) return;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  for (const search of queryAll<HTMLElement>(root, ".hsearch")) {
    if (boundSearches.has(search)) continue;
    const input = search.querySelector<HTMLInputElement>(".hinput");
    if (!input) continue;

    boundSearches.add(search);
    disposer.add(() => boundSearches.delete(search));

    const clear = search.querySelector<HTMLButtonElement>(".hsearch-clear");
    const update = (): void => {
      if (!clear) return;
      clear.hidden = input.value === "" || input.readOnly;
      clear.disabled = input.disabled;
    };

    disposer.listen(input, "input", update);
    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target === input.form) setTimeout(update);
      },
      true,
    );

    const observer = new MutationObserver(update);
    observer.observe(input, { attributeFilter: ["readonly", "disabled"] });
    disposer.observe(observer);

    disposer.listen(search, "keydown", (event) => {
      if (event.target !== input || event.isComposing || event.keyCode === 229) return;
      if (event.defaultPrevented || event.key !== "Escape" || input.value === "" || input.readOnly) return;
      event.preventDefault();
      empty(input);
    });

    if (clear) {
      disposer.listen(clear, "click", () => {
        empty(input);
        input.focus();
      });
    }

    update();
  }

  return disposer.dispose;
}
