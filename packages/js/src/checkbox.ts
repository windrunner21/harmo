import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundCheckboxes = new WeakSet<HTMLInputElement>();

/**
 * Syncs the DOM `.indeterminate` property on `.hcheckbox[data-indeterminate]`
 * inputs (since HTML has no native `indeterminate` attribute) and observes
 * attribute changes.
 */
export function initCheckbox(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const checkbox of queryAll<HTMLInputElement>(root, ".hcheckbox[data-indeterminate]")) {
    if (boundCheckboxes.has(checkbox)) continue;
    boundCheckboxes.add(checkbox);
    disposer.add(() => boundCheckboxes.delete(checkbox));

    const sync = (): void => {
      const attr = checkbox.getAttribute("data-indeterminate");
      checkbox.indeterminate = attr !== null && attr !== "false";
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(checkbox, { attributes: true, attributeFilter: ["data-indeterminate"] });
    disposer.observe(observer);
  }

  return disposer.dispose;
}
