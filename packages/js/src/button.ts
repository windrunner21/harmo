import { Disposer, parseCssTime, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

interface WidthAnimationState {
  animation: Animation;
  styles: Record<string, [string, string]>;
}

const widthChanges = new WeakMap<HTMLElement, WidthAnimationState>();
const boundHoldButtons = new WeakSet<HTMLElement>();
const boundToggleButtons = new WeakSet<HTMLElement>();
const guardedDocuments = new WeakMap<Document, { count: number; teardown: Cleanup }>();

const stopButtonWidthChange = (button: HTMLElement): void => {
  const playing = widthChanges.get(button);
  if (!playing) return;
  playing.animation.cancel();
  for (const [property, [value, priority]] of Object.entries(playing.styles)) {
    if (value) button.style.setProperty(property, value, priority);
    else button.style.removeProperty(property);
  }
  widthChanges.delete(button);
};

/**
 * Animates a `.hbutton`'s width smoothly across a DOM mutation (such as text or
 * loading-spinner changes), matching `@harmo-ui/react`'s `Button`.
 */
export function changeButtonWidth(button: HTMLElement, change: () => void): void {
  const from = button.offsetWidth;
  stopButtonWidthChange(button);
  change();
  const to = button.offsetWidth;
  if (from < 1 || to < 1 || Math.abs(from - to) < 1 || button.hasAttribute("data-instant")) return;
  if (prefersReducedMotion() || typeof button.animate !== "function") return;
  const style = getComputedStyle(button);
  const duration = parseCssTime(style.getPropertyValue("--harmo-duration-normal"), 200);
  const easing = style.getPropertyValue("--harmo-ease-out-cubic").trim() || "cubic-bezier(0.215, 0.61, 0.355, 1)";
  const playing: WidthAnimationState = {
    animation: button.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration, easing }),
    styles: {
      overflow: [button.style.getPropertyValue("overflow"), button.style.getPropertyPriority("overflow")],
      "white-space": [button.style.getPropertyValue("white-space"), button.style.getPropertyPriority("white-space")],
    },
  };
  widthChanges.set(button, playing);
  button.style.overflow = "hidden";
  button.style.whiteSpace = "nowrap";
  const done = (): void => {
    if (widthChanges.get(button) === playing) stopButtonWidthChange(button);
  };
  playing.animation.finished.then(done, done);
}

/**
 * Sets or clears loading state on a `.hbutton` with smooth width morphing and
 * spinner insertion.
 */
export function setButtonLoading(button: HTMLElement, loading: boolean): void {
  const busy = button.getAttribute("aria-busy") === "true";
  if (busy === loading) return;
  changeButtonWidth(button, () => {
    if (loading) {
      const existing = button.querySelector(":scope > .hspinner");
      if (!existing) {
        const spinner = button.ownerDocument.createElement("span");
        spinner.className = "hspinner";
        spinner.setAttribute("aria-hidden", "true");
        const label = button.querySelector(":scope > .hbutton-label");
        if (label) label.after(spinner);
        else button.append(spinner);
      }
      button.setAttribute("aria-busy", "true");
      button.setAttribute("aria-disabled", "true");
    } else {
      button.querySelector(":scope > .hspinner")?.remove();
      button.removeAttribute("aria-busy");
      button.removeAttribute("aria-disabled");
    }
  });
}

function attachAriaDisabledGuard(doc: Document): Cleanup {
  const existing = guardedDocuments.get(doc);
  if (existing) {
    existing.count += 1;
    return () => {
      existing.count -= 1;
      if (existing.count <= 0) {
        existing.teardown();
        guardedDocuments.delete(doc);
      }
    };
  }
  const disposer = new Disposer();
  const guard = (event: Event): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".hbutton")?.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
    }
  };
  disposer.listen(doc, "click", guard, true);
  disposer.listen(doc, "auxclick", guard, true);
  const entry = { count: 1, teardown: disposer.dispose };
  guardedDocuments.set(doc, entry);
  return () => {
    entry.count -= 1;
    if (entry.count <= 0) {
      entry.teardown();
      guardedDocuments.delete(doc);
    }
  };
}

function initHoldButton(button: HTMLElement): Cleanup {
  if (boundHoldButtons.has(button)) return () => {};
  boundHoldButtons.add(button);
  const disposer = new Disposer();
  disposer.add(() => boundHoldButtons.delete(button));

  const pressKeys = new Set(["Enter", " "]);
  const inactive = (): boolean => button.matches(":disabled") || button.getAttribute("aria-disabled") === "true";

  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let beatTimer: ReturnType<typeof setTimeout> | undefined;
  let held = false;
  let by: "pointer" | "key" | null = null;
  let pressed = false;

  const stop = (): void => {
    clearTimeout(holdTimer);
    holdTimer = undefined;
    by = null;
    button.removeAttribute("data-holding");
  };
  const unhold = (): void => {
    clearTimeout(beatTimer);
    beatTimer = undefined;
    held = false;
    button.removeAttribute("data-held");
  };
  const act = (): void => {
    stop();
    unhold();
    if (inactive()) return;
    button.dispatchEvent(new CustomEvent("harmo:hold", { bubbles: true, cancelable: true }));
  };
  const complete = (): void => {
    stop();
    if (inactive()) return;
    held = true;
    button.setAttribute("data-held", "");
    beatTimer = setTimeout(act, 200);
  };
  const start = (source: "pointer" | "key"): void => {
    by = source;
    button.setAttribute("data-holding", "");
    clearTimeout(holdTimer);
    const duration = parseCssTime(getComputedStyle(button).getPropertyValue("--hbutton-hold-duration"), 1500);
    holdTimer = setTimeout(complete, duration);
  };

  disposer.listen(button, "pointerdown", (event) => {
    pressed = true;
    if (held) return;
    if (!event.isPrimary) {
      stop();
      return;
    }
    if (event.button !== 0 || inactive()) return;
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    start("pointer");
  });

  for (const type of ["pointerup", "pointerleave", "pointercancel"] as const) {
    disposer.listen(button, type, () => {
      if (by === "pointer") stop();
    });
  }

  disposer.listen(button, "contextmenu", (event) => {
    if (by === "pointer" || held) event.preventDefault();
  });

  disposer.listen(button, "click", (event) => {
    event.preventDefault();
    const fromPress = pressed && event.detail > 0;
    pressed = false;
    if (fromPress || inactive() || held) return;
    act();
  });

  disposer.listen(button, "keydown", (event) => {
    if (!pressKeys.has(event.key)) return;
    event.preventDefault();
    if (event.repeat || inactive() || held) return;
    start("key");
  });

  disposer.listen(button, "keyup", (event) => {
    if (!pressKeys.has(event.key)) return;
    event.preventDefault();
    if (by === "key") stop();
  });

  disposer.listen(button, "blur", () => {
    if (!held) stop();
  });

  const observer = new MutationObserver(() => {
    if (!inactive()) return;
    stop();
    unhold();
  });
  observer.observe(button, { attributes: true, attributeFilter: ["disabled", "aria-disabled"] });
  disposer.observe(observer);
  disposer.add(() => {
    stop();
    unhold();
  });

  return disposer.dispose;
}

function initToggleButton(button: HTMLElement): Cleanup {
  if (boundToggleButtons.has(button)) return () => {};
  boundToggleButtons.add(button);
  const disposer = new Disposer();
  disposer.add(() => boundToggleButtons.delete(button));
  disposer.listen(button, "click", (event) => {
    if (event.defaultPrevented || button.getAttribute("aria-disabled") === "true") return;
    const pressed = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(pressed));
    button.dispatchEvent(new CustomEvent("harmo:toggle", { bubbles: true, detail: { pressed } }));
  });
  return disposer.dispose;
}

/**
 * Initializes Harmo `.hbutton` behaviors inside `root`:
 * - blocks activation on `aria-disabled="true"` buttons and links,
 * - wires hold-to-confirm on `.hbutton[data-hold]` (dispatches `harmo:hold`),
 * - wires opt-in toggle state on `.hbutton[data-toggle][aria-pressed]` (dispatches `harmo:toggle`).
 */
export function initButton(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  disposer.add(attachAriaDisabledGuard(doc));
  for (const button of queryAll<HTMLElement>(root, ".hbutton[data-hold]")) {
    disposer.add(initHoldButton(button));
  }
  for (const button of queryAll<HTMLElement>(root, ".hbutton[data-toggle][aria-pressed]")) {
    disposer.add(initToggleButton(button));
  }
  return disposer.dispose;
}
