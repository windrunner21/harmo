import { Disposer, parseCssTime, queryAll, type Cleanup } from "./types.ts";

const boundTriggers = new WeakSet<HTMLElement>();
const boundPinButtons = new WeakSet<HTMLElement>();

interface TooltipDocState {
  count: number;
  lastHide: number;
  lastTrigger: HTMLElement | null;
  teardown: Cleanup;
}

const docStates = new WeakMap<Document, TooltipDocState>();

function attachTooltipDocument(doc: Document): { state: TooltipDocState; release: Cleanup } {
  const existing = docStates.get(doc);
  if (existing) {
    existing.count += 1;
    return {
      state: existing,
      release: () => {
        existing.count -= 1;
        if (existing.count <= 0) {
          existing.teardown();
          docStates.delete(doc);
        }
      },
    };
  }

  const disposer = new Disposer();
  const openedAt = new WeakMap<EventTarget, number>();
  let openings = 0;

  const isShown = (tooltip: HTMLElement): boolean =>
    typeof tooltip.checkVisibility === "function" ? tooltip.checkVisibility({ visibilityProperty: true }) : !tooltip.hidden;

  const isTopmost = (tooltip: HTMLElement): boolean => {
    const open = [...doc.querySelectorAll<HTMLElement>(':popover-open:not([popover="manual"]), dialog:modal')];
    const order = (layer: HTMLElement): number => openedAt.get(layer) ?? 0;
    const latest = open.length ? Math.max(...open.map(order)) : 0;
    return open.every((layer) => order(layer) < latest || layer.contains(tooltip));
  };

  const state: TooltipDocState = {
    count: 1,
    lastHide: -Infinity,
    lastTrigger: null,
    teardown: disposer.dispose,
  };

  disposer.listen(
    doc,
    "beforetoggle",
    (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "open" && event.target) openedAt.set(event.target, ++openings);
    },
    true,
  );

  disposer.listen(doc, "keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const tooltip of doc.querySelectorAll<HTMLElement>(".htooltip")) {
      if (!isShown(tooltip)) continue;
      tooltip.setAttribute("data-dismissed", "");
      state.lastHide = performance.now();
      if (isTopmost(tooltip)) event.preventDefault();
    }
  });

  docStates.set(doc, state);
  return {
    state,
    release: () => {
      state.count -= 1;
      if (state.count <= 0) {
        state.teardown();
        docStates.delete(doc);
      }
    },
  };
}

/**
 * Initializes `.htooltip-trigger` inside `root` (warm-up delay sharing, Escape
 * dismissal, and tap-to-pin on `.hstat-header` / `[data-tooltip-pin]` triggers).
 */
export function initTooltip(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const { state, release } = attachTooltipDocument(doc);
  disposer.add(release);

  for (const trigger of queryAll<HTMLElement>(root, ".htooltip-trigger")) {
    if (boundTriggers.has(trigger)) continue;
    const tooltip = trigger.querySelector<HTMLElement>(":scope > .htooltip");
    if (!tooltip) continue;

    boundTriggers.add(trigger);
    disposer.add(() => boundTriggers.delete(trigger));

    let entered = 0;
    let delay = 0;

    disposer.listen(trigger, "pointerenter", () => {
      const recent = performance.now() - state.lastHide < 400;
      trigger.style.setProperty("--htooltip-delay", recent ? "0ms" : "");
      trigger.toggleAttribute("data-instant", recent);
      if (recent && state.lastTrigger !== trigger) state.lastTrigger?.setAttribute("data-instant", "");
      entered = performance.now();
      delay = recent ? 0 : parseCssTime(getComputedStyle(trigger).getPropertyValue("--harmo-tooltip-delay"), 300);
    });

    disposer.listen(trigger, "pointerleave", () => {
      if (performance.now() - entered >= delay) {
        state.lastHide = performance.now();
        state.lastTrigger = trigger;
      }
      tooltip.removeAttribute("data-dismissed");
    });

    disposer.listen(trigger, "focusin", () => {
      if (trigger.matches(":has(:focus-visible)")) trigger.setAttribute("data-instant", "");
    });

    disposer.listen(trigger, "focusout", () => tooltip.removeAttribute("data-dismissed"));

    const observer = new MutationObserver((records) => {
      if (trigger.hasAttribute("data-open") && records.some((record) => record.oldValue === null)) {
        tooltip.removeAttribute("data-dismissed");
      }
    });
    observer.observe(trigger, { attributeFilter: ["data-open"], attributeOldValue: true });
    disposer.observe(observer);
  }

  for (const button of queryAll<HTMLElement>(
    root,
    ".hstat-header .htooltip-trigger > button, .htooltip-trigger[data-tooltip-pin] > button",
  )) {
    if (boundPinButtons.has(button)) continue;
    const trigger = button.parentElement;
    if (!trigger) continue;

    boundPinButtons.add(button);
    disposer.add(() => boundPinButtons.delete(button));

    const unpin = (): void => trigger.removeAttribute("data-open");
    disposer.listen(button, "click", () => trigger.toggleAttribute("data-open"));
    disposer.listen(trigger, "focusout", unpin);
    disposer.listen(doc, "pointerdown", (event) => {
      if (event.target instanceof Node && !trigger.contains(event.target)) unpin();
    });
    disposer.listen(doc, "keydown", (event) => {
      if (event.key === "Escape") unpin();
    });
  }

  return disposer.dispose;
}
