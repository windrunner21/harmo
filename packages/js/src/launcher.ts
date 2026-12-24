import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundLaunchers = new WeakSet<HTMLElement>();

export interface LauncherToggleDetail {
  open: boolean;
}

/**
 * Initializes `.hlauncher` widgets inside `root`:
 * - toggles `data-open` on `.hlauncher-panel` and `aria-expanded` on `.hlauncher-button`,
 * - moves focus to `[data-autofocus]` (or the panel) when opened from the button,
 * - closes on Escape or `[data-launcher-close]` click, returning focus to the button
 *   when focus was inside the panel,
 * - dispatches `harmo:toggle` (`{ open }`) on state change.
 */
export function initLauncher(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const launcher of queryAll<HTMLElement>(root, ".hlauncher")) {
    if (boundLaunchers.has(launcher)) continue;
    const panel = launcher.querySelector<HTMLElement>(":scope > .hlauncher-panel");
    const button = launcher.querySelector<HTMLButtonElement>(":scope > .hlauncher-button");
    if (!panel || !button) continue;

    boundLaunchers.add(launcher);
    disposer.add(() => boundLaunchers.delete(launcher));

    const toggle = (open: boolean, pressed = false): void => {
      if (open === panel.hasAttribute("data-open")) return;
      const focusedInside = panel.matches(":focus-within");
      panel.toggleAttribute("data-open", open);
      button.setAttribute("aria-expanded", String(open));
      if (open) {
        if (pressed) {
          (panel.querySelector<HTMLElement>("[data-autofocus]") ?? panel).focus();
        }
      } else if (focusedInside) {
        button.focus();
      }
      launcher.dispatchEvent(
        new CustomEvent<LauncherToggleDetail>("harmo:toggle", { bubbles: true, detail: { open } }),
      );
    };

    disposer.listen(button, "click", () => toggle(!panel.hasAttribute("data-open"), true));
    disposer.listen(panel, "keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      toggle(false);
    });
    disposer.listen(panel, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-launcher-close]")) toggle(false);
    });
  }

  return disposer.dispose;
}
