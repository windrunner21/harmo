import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundMenuButtons = new WeakSet<HTMLElement>();

/**
 * Toggles `aria-expanded` on `.hmenu-button` elements that do not target a
 * popover (`popovertarget` buttons are kept in sync by `initPopup`), and
 * dispatches `harmo:toggle` (`{ expanded }`).
 */
export function initMenuButton(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const button of queryAll<HTMLElement>(root, ".hmenu-button:not([popovertarget])")) {
    if (boundMenuButtons.has(button)) continue;
    boundMenuButtons.add(button);
    disposer.add(() => boundMenuButtons.delete(button));

    disposer.listen(button, "click", (event) => {
      if (event.defaultPrevented || button.getAttribute("aria-disabled") === "true") return;
      const expanded = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(expanded));
      button.dispatchEvent(new CustomEvent("harmo:toggle", { bubbles: true, detail: { expanded } }));
    });
  }

  return disposer.dispose;
}
