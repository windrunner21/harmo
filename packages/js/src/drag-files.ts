import { Disposer, type Cleanup } from "./types.ts";

export type FileDropState = "over" | "page" | null;

export interface FileDropOptions {
  /** Called with `"over"` when files are dragged over `area`, `"page"` when over the page elsewhere, or `null` when dragging ends. */
  show: (state: FileDropState) => void;
  /** Called with dropped files (excluding directories). */
  take: (files: File[]) => void;
  /** Whether this drop target is active at all (default `() => true`). */
  enabled?: () => boolean;
  /** Whether this drop target currently accepts drops (default `() => true`). */
  takes?: () => boolean;
}

const areasByDoc = new WeakMap<Document, Map<HTMLElement, () => boolean>>();
const answeredEvents = new WeakSet<Event>();

function getAreas(doc: Document): Map<HTMLElement, () => boolean> {
  let map = areasByDoc.get(doc);
  if (!map) {
    map = new Map();
    areasByDoc.set(doc, map);
  }
  return map;
}

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

function elementOf(event: Event): Element | null {
  if (event.target instanceof Element) return event.target;
  if (event.target instanceof Node) return event.target.parentElement;
  return null;
}

function areaOf(doc: Document, event: Event): HTMLElement | null {
  const areas = getAreas(doc);
  for (let node = elementOf(event); node; node = node.parentElement) {
    if (node instanceof HTMLElement && areas.get(node)?.()) return node;
  }
  return null;
}

function leftToOthers(doc: Document, event: DragEvent): boolean {
  if (event.defaultPrevented && !answeredEvents.has(event)) return true;
  if (areaOf(doc, event)) return false;
  const element = elementOf(event);
  return (
    Boolean(element instanceof HTMLElement && element.isContentEditable) ||
    Boolean(element?.closest("input:not(.hfile-input-control), textarea"))
  );
}

/**
 * Watches document-level file drag-and-drop for `area`, resolving nested drop
 * targets to the innermost active area and preventing missed drops from opening
 * files in the browser tab.
 */
export function watchFileDrop(area: HTMLElement, options: FileDropOptions): Cleanup {
  const doc = area.ownerDocument ?? document;
  const areas = getAreas(doc);
  const { show, take, enabled = () => true, takes = () => true } = options;

  const disposer = new Disposer();
  areas.set(area, takes);
  disposer.add(() => {
    if (areas.get(area) === takes) areas.delete(area);
  });

  let depth = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const inside = (event: Event): boolean => areaOf(doc, event) === area;
  const end = (): void => {
    depth = 0;
    clearTimeout(timer);
    timer = undefined;
    show(null);
  };
  disposer.add(end);

  const ignored = (event: DragEvent): boolean => {
    if (!enabled()) {
      end();
      return true;
    }
    return !carriesFiles(event);
  };

  const answer = (event: DragEvent): void => {
    show(inside(event) ? "over" : "page");
    clearTimeout(timer);
    timer = setTimeout(end, 2000);
    if (leftToOthers(doc, event)) return;
    answeredEvents.add(event);
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = areaOf(doc, event) ? "copy" : "none";
    }
  };

  disposer.listen(doc, "dragenter", (event) => {
    if (ignored(event)) return;
    depth += 1;
    answer(event);
  });

  disposer.listen(doc, "dragleave", (event) => {
    if (ignored(event)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) end();
  });

  disposer.listen(doc, "dragover", (event) => {
    if (!ignored(event)) answer(event);
  });

  disposer.listen(doc, "drop", (event) => {
    end();
    if (ignored(event) || leftToOthers(doc, event)) return;
    answeredEvents.add(event);
    event.preventDefault();
    if (!inside(event)) return;
    const items = event.dataTransfer?.items;
    const files: File[] = [];
    if (items && items.length > 0) {
      for (const item of items) {
        if (item.kind !== "file") continue;
        const entry = (item as DataTransferItem & { webkitGetAsEntry?: () => { isDirectory?: boolean } | null })
          .webkitGetAsEntry?.();
        if (entry?.isDirectory) continue;
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    } else if (event.dataTransfer?.files) {
      files.push(...event.dataTransfer.files);
    }
    if (files.length > 0) take(files);
  });

  return disposer.dispose;
}
