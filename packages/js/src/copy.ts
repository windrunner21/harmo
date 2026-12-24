import { changeButtonWidth } from "./button.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundCopies = new WeakSet<HTMLElement>();

/**
 * Initializes `.hcopy` buttons inside `root`.
 *
 * Reads the value to copy from:
 * - the sibling `.hinput` inside `.hcopy-field`, or
 * - `data-copy` on the button, or
 * - `data-share` (uses `navigator.share` when available, otherwise copies the URL).
 *
 * Provide the confirmed text via `data-copied-label` (Harmo ships no built-in text).
 * Dispatches `harmo:copy` with `{ value }` after copying succeeds.
 */
export function initCopy(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const button of queryAll<HTMLElement>(root, ".hcopy")) {
    if (boundCopies.has(button)) continue;
    boundCopies.add(button);
    disposer.add(() => boundCopies.delete(button));

    const trigger = button.parentElement?.matches(".htooltip-trigger") ? button.parentElement : null;
    const tooltip = trigger?.querySelector<HTMLElement>(":scope > .htooltip") ?? null;
    const next = (trigger ?? button).nextElementSibling;
    const status = next instanceof HTMLElement && next.getAttribute("role") === "status" ? next : null;
    const field = button.closest(".hcopy-field")?.querySelector<HTMLInputElement>(".hinput") ?? null;
    const text = button.querySelector<HTMLElement>(".hbutton-label");
    const label = (tooltip ?? text)?.textContent ?? "";

    const say = (words: string): void => {
      if (tooltip) tooltip.textContent = words;
      else if (text) changeButtonWidth(button, () => (text.textContent = words));
    };

    const copies = (): string => button.dataset.share ?? (field ? field.value : (button.dataset.copy ?? ""));

    let timer: ReturnType<typeof setTimeout> | undefined;
    let announced = 0;
    let copied: string | undefined;
    disposer.add(() => clearTimeout(timer));

    const reset = (): void => {
      button.removeAttribute("data-copied");
      trigger?.removeAttribute("data-open");
      if (label) say(label);
      if (status) status.textContent = "";
    };

    const confirm = (): void => {
      const copiedLabel = button.dataset.copiedLabel ?? "";
      button.setAttribute("data-copied", "");
      trigger?.setAttribute("data-open", "");
      if (copiedLabel) {
        say(copiedLabel);
        if (status) status.textContent = copiedLabel + (announced++ % 2 ? "\u00a0" : "");
      }
      clearTimeout(timer);
      timer = setTimeout(reset, 2000);
    };

    const takeBack = (): void => {
      if (!button.hasAttribute("data-copied") || copies() === copied) return;
      clearTimeout(timer);
      reset();
    };

    if (field) {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      if (descriptor?.get && descriptor.set) {
        const ownBefore = Object.getOwnPropertyDescriptor(field, "value");
        Object.defineProperty(field, "value", {
          configurable: true,
          get() {
            return descriptor.get!.call(this);
          },
          set(value: string) {
            const before = descriptor.get!.call(this);
            descriptor.set!.call(this, value);
            if (descriptor.get!.call(this) !== before) takeBack();
          },
        });
        disposer.add(() => {
          if (ownBefore) Object.defineProperty(field, "value", ownBefore);
          else delete (field as { value?: unknown }).value;
        });
      }
      disposer.listen(field, "input", takeBack);
      disposer.listen(
        doc,
        "reset",
        (event) => {
          if (event.target !== field.form) return;
          setTimeout(() => {
            if (!event.defaultPrevented) takeBack();
          });
        },
        true,
      );
    }

    const observer = new MutationObserver(takeBack);
    observer.observe(button, { attributeFilter: ["data-copy", "data-share"] });
    disposer.observe(observer);

    disposer.listen(button, "click", async (event) => {
      if (event.defaultPrevented || button.getAttribute("aria-disabled") === "true") return;
      const { share, shareTitle } = button.dataset;
      const copying = copies();
      try {
        if (share !== undefined && typeof navigator.share === "function") {
          const data: ShareData = { url: share, title: shareTitle };
          if (!navigator.canShare || navigator.canShare(data)) {
            try {
              await navigator.share(data);
            } catch (error) {
              if (error instanceof DOMException && error.name === "AbortError") return;
              throw error;
            }
            return;
          }
        }
        await navigator.clipboard.writeText(copying);
        if (copies() !== copying) return;
        copied = copying;
        confirm();
        button.dispatchEvent(new CustomEvent("harmo:copy", { bubbles: true, detail: { value: copying } }));
      } catch {
        // Clipboard permission denied or unavailable; leave state unchanged.
      }
    });
  }

  return disposer.dispose;
}
