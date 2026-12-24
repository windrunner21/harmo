import { watchFileDrop } from "./drag-files.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundDropZones = new WeakSet<HTMLElement>();

export interface FilesEventDetail {
  files: File[];
}

/**
 * Initializes `.hdrop-zone` elements inside `root`:
 * - sets `data-dragging` while files are dragged over the zone,
 * - wires optional `[data-pick]` trigger buttons to `:scope > input[type="file"]`,
 * - dispatches `harmo:files` (`{ files }`) when files are dropped or picked.
 */
export function initDropZone(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const zone of queryAll<HTMLElement>(root, ".hdrop-zone")) {
    if (boundDropZones.has(zone)) continue;
    boundDropZones.add(zone);
    disposer.add(() => boundDropZones.delete(zone));

    const picker = zone.querySelector<HTMLInputElement>(':scope > input[type="file"]');
    const hand = (files: File[]): void => {
      if (files.length === 0) return;
      zone.dispatchEvent(new CustomEvent<FilesEventDetail>("harmo:files", { bubbles: true, detail: { files } }));
    };

    disposer.add(
      watchFileDrop(zone, {
        show: (state) => zone.toggleAttribute("data-dragging", state === "over"),
        take: hand,
        enabled: () => !(picker?.disabled ?? false),
        takes: () => !(picker?.matches(":disabled") ?? false),
      }),
    );

    const pickButton = zone.querySelector<HTMLElement>("[data-pick]");
    if (pickButton && picker) {
      disposer.listen(pickButton, "click", () => picker.click());
    }
    if (picker) {
      disposer.listen(picker, "change", () => {
        const picked = picker.files ? [...picker.files] : [];
        picker.value = "";
        hand(picked);
      });
    }
  }

  return disposer.dispose;
}
