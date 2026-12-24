import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundPasswordToggles = new WeakSet<HTMLButtonElement>();

/**
 * Initializes `.hpassword-toggle` buttons inside `root`:
 * - shows the toggle only while the controlled input has a value,
 * - toggles input `type` between `"password"` and `"text"` with `aria-pressed`,
 * - updates sibling `.htooltip` text using `data-hide-label` and `data-show-label`,
 * - re-hides the password on form submit, form reset, and bfcache `pageshow`.
 */
export function initPassword(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const toggle of queryAll<HTMLButtonElement>(root, ".hpassword-toggle")) {
    if (boundPasswordToggles.has(toggle)) continue;
    const controlsId = toggle.getAttribute("aria-controls");
    const input = controlsId ? doc.getElementById(controlsId) : null;
    if (!(input instanceof HTMLInputElement)) continue;

    boundPasswordToggles.add(toggle);
    disposer.add(() => boundPasswordToggles.delete(toggle));

    const tip = toggle.parentElement?.querySelector<HTMLElement>(".htooltip") ?? null;
    const showLabel = toggle.dataset.showLabel ?? tip?.textContent ?? "";
    const hideLabel = toggle.dataset.hideLabel ?? "";

    const reveal = (show: boolean): void => {
      toggle.setAttribute("aria-pressed", String(show));
      input.type = show ? "text" : "password";
      if (tip && (show ? hideLabel : showLabel)) {
        tip.textContent = show ? hideLabel : showLabel;
      }
    };

    const sync = (): void => {
      toggle.hidden = input.value === "";
      toggle.disabled = input.disabled;
    };

    disposer.listen(toggle, "click", () => {
      reveal(toggle.getAttribute("aria-pressed") !== "true");
    });

    disposer.listen(input, "input", sync);

    const observer = new MutationObserver(sync);
    observer.observe(input, { attributes: true, attributeFilter: ["disabled"] });
    disposer.observe(observer);

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== input.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          reveal(false);
          sync();
        });
      },
      true,
    );

    disposer.listen(
      doc,
      "submit",
      (event) => {
        if (event.target === input.form) reveal(false);
      },
      true,
    );

    disposer.listen(win, "pageshow", (event) => {
      if (event.persisted) reveal(false);
    });

    sync();
  }

  return disposer.dispose;
}
