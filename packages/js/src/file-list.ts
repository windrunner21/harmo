import { Disposer, parseCssTime, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

const boundFileLists = new WeakSet<HTMLElement>();

function placeOf(tile: HTMLElement): [number, number] {
  const moved = getComputedStyle(tile).translate;
  const parts = moved === "none" ? [] : moved.split(" ").map(Number.parseFloat);
  const x = Number.isFinite(parts[0]) ? parts[0]! : 0;
  const y = Number.isFinite(parts[1]) ? parts[1]! : 0;
  return [tile.offsetLeft + x, tile.offsetTop + y];
}

function animateOut(row: HTMLElement, grid: boolean): Promise<void> {
  if (typeof row.animate !== "function") return Promise.resolve();
  const still = prefersReducedMotion();
  const style = getComputedStyle(row);
  const from: Keyframe = { opacity: style.opacity };
  const to: Keyframe = { opacity: 0 };

  if (!still && grid) {
    from.transform = style.transform;
    to.transform = "scale(0.96)";
  }
  if (!still && !grid && row.localName === "li") {
    from.blockSize = `${row.offsetHeight}px`;
    to.blockSize = "0px";
    for (const side of [
      "paddingBlockStart",
      "paddingBlockEnd",
      "borderBlockStartWidth",
      "borderBlockEndWidth",
    ] as const) {
      from[side] = style[side];
      to[side] = "0px";
    }
    const gap = row.parentElement ? Number.parseFloat(getComputedStyle(row.parentElement).rowGap) || 0 : 0;
    const margin = row.nextElementSibling ? "marginBlockEnd" : row.previousElementSibling ? "marginBlockStart" : null;
    if (margin) {
      from[margin] = "0px";
      to[margin] = `${-gap}px`;
    }
  }

  const duration = parseCssTime(style.getPropertyValue("--harmo-duration-fast"), 150);
  const easing = style.getPropertyValue("--harmo-ease-out-cubic").trim() || "ease-out";
  return row
    .animate([from, to], { duration, easing, fill: "forwards" })
    .finished.then(
      () => {},
      () => {},
    );
}

function releaseBlobs(row: HTMLElement): void {
  for (const node of row.querySelectorAll<HTMLImageElement | HTMLAnchorElement>('img[src^="blob:"], a[href^="blob:"]')) {
    const url = node instanceof HTMLImageElement ? node.src : node.href;
    if (!(node instanceof HTMLImageElement) || node.complete) {
      URL.revokeObjectURL(url);
    } else {
      for (const type of ["load", "error"] as const) {
        node.addEventListener(type, () => URL.revokeObjectURL(url), { once: true });
      }
    }
  }
}

/**
 * Smoothly animates and removes a row from a `.hfile-list`, moving keyboard
 * focus to the next/previous `.hfile-list-remove` button (or back to the list)
 * and sliding remaining grid tiles into place.
 */
export function removeFileListRow(row: HTMLElement): Promise<void> {
  if (row.hasAttribute("data-leaving")) return Promise.resolve();
  const parent = row.parentElement;
  if (!parent) {
    row.remove();
    return Promise.resolve();
  }
  const doc = row.ownerDocument ?? document;
  const grid = parent.dataset.layout === "grid";

  row.dataset.leaving = "";
  if (row.contains(doc.activeElement)) {
    const others = [...parent.children].filter(
      (child): child is HTMLElement => child instanceof HTMLElement && child !== row && !child.hasAttribute("data-leaving"),
    );
    const next =
      others.find((other) => Boolean(row.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING)) ??
      others.at(-1);
    const target = next?.querySelector<HTMLElement>(".hfile-list-remove") ?? parent;
    target.focus();
  }

  row.inert = true;
  releaseBlobs(row);

  return animateOut(row, grid).then(() => {
    const siblings = [...parent.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
    const before = new Map<HTMLElement, [number, number]>(siblings.map((tile) => [tile, placeOf(tile)]));
    row.remove();
    if (!grid || prefersReducedMotion()) return;
    for (const tile of parent.children) {
      if (!(tile instanceof HTMLElement) || typeof tile.animate !== "function") continue;
      for (const slide of tile.getAnimations()) {
        if (slide.id === "hfile-list-slide") slide.cancel();
      }
      const prev = before.get(tile);
      if (!prev) continue;
      const [left, top] = prev;
      if (left === tile.offsetLeft && top === tile.offsetTop) continue;
      const style = getComputedStyle(tile);
      tile.animate(
        [{ translate: `${left - tile.offsetLeft}px ${top - tile.offsetTop}px` }, { translate: "0 0" }],
        {
          id: "hfile-list-slide",
          duration: parseCssTime(style.getPropertyValue("--harmo-duration-normal"), 200),
          easing: style.getPropertyValue("--harmo-ease-in-out-cubic").trim() || "ease-in-out",
        },
      );
    }
  });
}

/**
 * Initializes `.hfile-list` inside `root`: clicking `.hfile-list-remove`
 * dispatches a cancelable `harmo:file-remove` event and, unless prevented,
 * animates and removes the row cleanly.
 */
export function initFileList(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const list of queryAll<HTMLElement>(root, ".hfile-list:not([data-no-script])")) {
    if (boundFileLists.has(list)) continue;
    boundFileLists.add(list);
    disposer.add(() => boundFileLists.delete(list));

    disposer.listen(list, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const removeButton = target?.closest<HTMLElement>(".hfile-list-remove");
      if (!removeButton || event.defaultPrevented) return;
      const row = removeButton.closest<HTMLElement>(".hfile-list-item, li, tr");
      if (!row || !list.contains(row)) return;

      const cancelable = new CustomEvent("harmo:file-remove", {
        bubbles: true,
        cancelable: true,
        detail: { row },
      });
      if (!row.dispatchEvent(cancelable)) return;
      void removeFileListRow(row);
    });
  }

  return disposer.dispose;
}
