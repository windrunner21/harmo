import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundTextAreas = new WeakSet<HTMLTextAreaElement>();

/**
 * Keeps `.htextarea-counter` elements current for `textarea[data-counter]`
 * fields inside `root`. The `data-counter` attribute may be empty (renders
 * `"{length}/{max}"`) or a format template containing `{length}`, `{max}`,
 * and/or `{left}`.
 */
export function initTextArea(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const textarea of queryAll<HTMLTextAreaElement>(root, "textarea[data-counter]")) {
    if (boundTextAreas.has(textarea)) continue;
    const counter = textarea.closest(".hfield")?.querySelector<HTMLElement>(".htextarea-counter") ?? null;
    if (!counter) continue;

    boundTextAreas.add(textarea);
    disposer.add(() => boundTextAreas.delete(textarea));

    const template = textarea.dataset.counter ?? "";
    const update = (): void => {
      const length = textarea.value.length;
      const max = textarea.maxLength;
      counter.textContent = template
        ? template
            .replaceAll("{length}", String(length))
            .replaceAll("{max}", String(max))
            .replaceAll("{left}", String(max - length))
        : `${length}/${max}`;
    };

    disposer.listen(textarea, "input", update);
    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== textarea.form) return;
        setTimeout(() => {
          if (!event.defaultPrevented) update();
        });
      },
      true,
    );
    update();
  }

  return disposer.dispose;
}
