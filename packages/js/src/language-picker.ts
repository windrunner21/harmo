import { changeButtonWidth } from "./button.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundLanguagePickers = new WeakSet<HTMLElement>();

export interface LanguageChangeDetail {
  lang: string | null;
  option: HTMLElement;
}

function regionNameOf(regionLabel: Element): string {
  return [...regionLabel.childNodes]
    .filter((node) => !(node instanceof Element && node.matches(".hlanguage-picker-icon")))
    .map((node) => node.textContent ?? "")
    .join("")
    .trim();
}

/**
 * Initializes `.hlanguage-picker[popovertarget]` triggers inside `root`:
 * - blocks opening (and closes open popups) while `aria-disabled="true"`,
 * - smoothly updates the trigger label (with optional region name) via
 *   `changeButtonWidth`,
 * - maps Left/Right arrows (RTL-aware) to Up/Down in `.hlanguage-picker-regions`,
 * - dispatches `harmo:language` (`{ lang, option }`) on selection.
 */
export function initLanguagePicker(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const trigger of queryAll<HTMLElement>(root, ".hlanguage-picker[popovertarget]")) {
    if (boundLanguagePickers.has(trigger)) continue;
    const targetId = trigger.getAttribute("popovertarget");
    const popup = targetId ? doc.getElementById(targetId) : null;
    const listbox = popup?.querySelector<HTMLElement>(".hlistbox") ?? null;
    const label = trigger.querySelector<HTMLElement>(".hbutton-label");
    if (!popup || !listbox || !label) continue;

    boundLanguagePickers.add(trigger);
    disposer.add(() => boundLanguagePickers.delete(trigger));

    const inactive = (): boolean => trigger.getAttribute("aria-disabled") === "true";

    disposer.listen(
      popup,
      "beforetoggle",
      (rawEvent) => {
        const event = rawEvent as ToggleEvent;
        if (event.newState === "open" && inactive()) event.preventDefault();
      },
      { capture: true },
    );

    const disabledObserver = new MutationObserver(() => {
      if (inactive() && popup.matches(":popover-open")) popup.hidePopover();
    });
    disabledObserver.observe(trigger, { attributes: true, attributeFilter: ["aria-disabled"] });
    disposer.observe(disabledObserver);

    disposer.listen(listbox, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (!option || option.getAttribute("aria-disabled") === "true" || inactive() || event.defaultPrevented) return;
      const langNode = option.querySelector<HTMLElement>(".hoption-label [lang]");
      const fallbackLabel = option.querySelector<HTMLElement>(".hoption-label");
      const region = option.closest(".hoption-group")?.querySelector(".hoption-group-label") ?? null;

      const parts: (Node | string)[] = [
        langNode ? langNode.cloneNode(true) : doc.createTextNode((fallbackLabel?.textContent ?? "").trim()),
      ];
      if (region) {
        const span = doc.createElement("span");
        span.className = "hlanguage-picker-region";
        span.textContent = regionNameOf(region);
        parts.unshift(span, " ");
      }
      changeButtonWidth(trigger, () => label.replaceChildren(...parts));
      trigger.dispatchEvent(
        new CustomEvent<LanguageChangeDetail>("harmo:language", {
          bubbles: true,
          detail: { lang: langNode?.getAttribute("lang") ?? option.dataset.value ?? null, option },
        }),
      );
    });

    if (popup.matches(".hlanguage-picker-regions")) {
      disposer.listen(trigger, "keydown", (event) => {
        if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || !popup.matches(":popover-open")) return;
        event.preventDefault();
        const back = (event.key === "ArrowLeft") !== (getComputedStyle(listbox).direction === "rtl");
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: back ? "ArrowUp" : "ArrowDown", bubbles: true, cancelable: true }),
        );
      });
    }
  }

  return disposer.dispose;
}
