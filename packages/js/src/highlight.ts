import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundHighlights = new WeakSet<HTMLElement>();

const COPIED_STYLES = [
  "boxSizing",
  "width",
  "height",
  "paddingTop",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "direction",
  "unicodeBidi",
  "fontFamily",
  "fontFeatureSettings",
  "fontKerning",
  "fontSize",
  "fontStretch",
  "fontStyle",
  "fontVariant",
  "fontVariationSettings",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "overflowWrap",
  "tabSize",
  "textAlign",
  "textIndent",
  "textTransform",
  "wordBreak",
  "wordSpacing",
] as const;

const ALLOWED_TYPES = new Set(["text", "textarea", "email", "tel", "url"]);

function scrollbarSize(space: number): number {
  return Math.max(0, Math.round(space));
}

/**
 * Triggers a highlight backdrop redraw after programmatically updating an
 * input or textarea value.
 */
export function redrawHighlight(field: HTMLInputElement | HTMLTextAreaElement): void {
  field.dispatchEvent(new CustomEvent("harmo:redraw"));
}

/**
 * Initializes highlight backdrops (`.hinput-highlight-backdrop`,
 * `.htextarea-highlight-backdrop`, or any element with `data-pattern`) inside
 * `root`, mirroring typography, scrollbar padding, and scroll position while
 * wrapping regex matches in `<mark>`.
 */
export function initHighlight(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  const selector = ".hinput-highlight-backdrop, .htextarea-highlight-backdrop, [data-pattern]";
  for (const backdrop of queryAll<HTMLElement>(root, selector)) {
    if (boundHighlights.has(backdrop)) continue;
    const prev = backdrop.previousElementSibling;
    if (!(prev instanceof HTMLInputElement || prev instanceof HTMLTextAreaElement)) continue;
    if (!ALLOWED_TYPES.has(prev.type)) continue;
    const text = backdrop.firstElementChild;
    if (!(text instanceof HTMLElement)) continue;

    boundHighlights.add(backdrop);
    disposer.add(() => boundHighlights.delete(backdrop));

    const field = prev;
    const isTextArea = field.localName === "textarea";
    const scroller = isTextArea ? backdrop : text;

    const patternNow = (): RegExp | null => {
      const source = backdrop.dataset.pattern;
      if (!source) return null;
      const flags = [...new Set(`g${backdrop.dataset.flags ?? ""}`)].join("");
      try {
        return new RegExp(source, flags);
      } catch {
        return null;
      }
    };

    const follow = (): void => {
      scroller.scrollLeft = field.scrollLeft;
      scroller.scrollTop = field.scrollTop;
    };

    const matchLayout = (): void => {
      const style = getComputedStyle(field);
      for (const name of COPIED_STYLES) {
        backdrop.style[name] = style[name];
      }
      backdrop.style.whiteSpace = field.getAttribute("wrap")?.toLowerCase() === "off" ? "pre" : style.whiteSpace;
      backdrop.style.inset = `${field.offsetTop}px auto auto ${field.offsetLeft}px`;
      const start = isTextArea ? field.clientLeft - Number.parseFloat(style.borderLeftWidth) : 0;
      const end = isTextArea
        ? field.offsetWidth - field.clientWidth - field.clientLeft - Number.parseFloat(style.borderRightWidth)
        : 0;
      const below = isTextArea
        ? field.offsetHeight - field.clientHeight - field.clientTop - Number.parseFloat(style.borderBottomWidth)
        : 0;
      backdrop.style.paddingLeft = `${Number.parseFloat(style.paddingLeft) + scrollbarSize(start)}px`;
      backdrop.style.paddingRight = `${Number.parseFloat(style.paddingRight) + scrollbarSize(end)}px`;
      backdrop.style.paddingBottom = `${Number.parseFloat(style.paddingBottom) + scrollbarSize(below)}px`;
      follow();
    };

    const draw = (): void => {
      const { value } = field;
      const regex = patternNow();
      const parts: (string | Node)[] = [];
      let end = 0;
      if (regex) {
        for (const found of value.matchAll(regex)) {
          if (!found[0] || found.index === undefined) continue;
          if (found.index > end) parts.push(value.slice(end, found.index));
          const mark = doc.createElement("mark");
          mark.textContent = found[0];
          parts.push(mark);
          end = found.index + found[0].length;
        }
      }
      const ending = isTextArea ? "\n" : "";
      if (end < value.length || ending) parts.push(value.slice(end) + ending);
      text.replaceChildren(...parts);
      matchLayout();
    };

    disposer.listen(field, "input", draw);
    disposer.listen(field, "harmo:redraw", draw);
    disposer.listen(field, "scroll", follow, { passive: true });
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(matchLayout);
      observer.observe(field);
      disposer.observe(observer);
    }
    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target === field.form) setTimeout(draw);
      },
      true,
    );
    draw();
  }

  return disposer.dispose;
}
