import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundTagRemoves = new WeakSet<HTMLElement>();

export interface TagRemoveDetail {
  tag: HTMLElement;
}

/**
 * Initializes opt-in removable `.htag-remove[data-remove]` buttons inside `root`:
 * dispatches a cancelable `harmo:tag-remove` event and, unless prevented, removes
 * the parent `.htag` (or enclosing `<li>` when inside `.htag-list`) and moves
 * keyboard focus cleanly to the next/previous tag or container.
 */
export function initTag(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const button of queryAll<HTMLElement>(root, ".htag-remove[data-remove]")) {
    if (boundTagRemoves.has(button)) continue;
    boundTagRemoves.add(button);
    disposer.add(() => boundTagRemoves.delete(button));

    disposer.listen(button, "click", () => {
      const tag = button.closest<HTMLElement>(".htag");
      if (!tag) return;
      const item = tag.parentElement?.matches(".htag-list > li") ? tag.parentElement : tag;

      const cancelable = new CustomEvent<TagRemoveDetail>("harmo:tag-remove", {
        bubbles: true,
        cancelable: true,
        detail: { tag },
      });
      if (!tag.dispatchEvent(cancelable)) return;

      if (doc.activeElement === button) {
        const next =
          item.nextElementSibling?.querySelector<HTMLElement>(".htag-remove") ??
          item.previousElementSibling?.querySelector<HTMLElement>(".htag-remove");
        const holder = item.parentElement;
        if (next) {
          next.focus();
        } else if (holder) {
          holder.tabIndex = -1;
          holder.focus();
        }
      }
      item.remove();
    });
  }

  return disposer.dispose;
}
