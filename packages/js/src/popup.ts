import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundPopups = new WeakSet<HTMLElement>();

/**
 * Initializes `.hpopup[popover]` inside `root`:
 * - keeps `aria-expanded` in sync on its invoker,
 * - keeps closing popups laid out (`data-closing`) until their fade ends,
 * - refits anchor positioning on each open (`data-refit`),
 * - tracks `data-side="top" | "bottom"` and pins closing coordinates (`data-pinned`),
 * - restores focus when a nested popup closes.
 */
export function initPopup(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const popup of queryAll<HTMLElement>(root, ".hpopup[popover]")) {
    if (boundPopups.has(popup)) continue;
    boundPopups.add(popup);
    disposer.add(() => boundPopups.delete(popup));

    let openings = 0;
    let closings = 0;

    disposer.listen(popup, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.defaultPrevented) return;
      const opened = ++openings;

      if (event.newState !== "open") {
        const closed = ++closings;
        popup.setAttribute("data-closing", "");
        popup.addEventListener(
          "toggle",
          (toggleRaw) => {
            const toggleEvent = toggleRaw as ToggleEvent;
            if (toggleEvent.newState !== "closed") return;
            const release = (): void => {
              if (closed === closings && !popup.matches(":popover-open")) {
                popup.removeAttribute("data-closing");
              }
            };
            const fadeOf = (): Animation | undefined =>
              popup
                .getAnimations()
                .find((animation) => animation instanceof CSSTransition && animation.transitionProperty === "opacity");
            const wait = (fade: Animation | undefined): void => {
              if (fade) fade.finished.then(release, release);
              else release();
            };
            const fade = fadeOf();
            if (fade) wait(fade);
            else requestAnimationFrame(() => wait(fadeOf()));
          },
          { once: true },
        );
        return;
      }

      popup.addEventListener(
        "toggle",
        (toggleRaw) => {
          const toggleEvent = toggleRaw as ToggleEvent;
          if (toggleEvent.newState !== "open" || !popup.matches(":popover-open")) return;
          closings += 1;
          popup.removeAttribute("data-closing");
        },
        { once: true },
      );

      const isCurrent = (): boolean => opened === openings && popup.matches(":popover-open");
      popup.toggleAttribute("data-refit");
      popup.addEventListener(
        "toggle",
        (toggleRaw) => {
          const toggleEvent = toggleRaw as ToggleEvent;
          if (toggleEvent.newState !== "open" || !isCurrent()) return;
          popup.toggleAttribute("data-refit");
          const fade = popup
            .getAnimations()
            .find((animation) => animation instanceof CSSTransition && animation.transitionProperty === "opacity");
          fade?.finished
            .catch(() => {})
            .then(() => {
              if (isCurrent() && getComputedStyle(popup).opacity !== "1") popup.toggleAttribute("data-refit");
            });
        },
        { once: true },
      );
    });

    if (popup.matches(".hmentions > .hpopup")) continue;

    const invoker = popup.id
      ? [...doc.querySelectorAll<HTMLElement>(`[popovertarget="${CSS.escape(popup.id)}"]`)].find(
          (element) => !popup.contains(element),
        )
      : undefined;
    const anchor = popup.style.getPropertyValue("position-anchor").trim();
    const trigger =
      invoker ??
      [...doc.querySelectorAll<HTMLElement>('[style*="anchor-name"]')].find(
        (element) => anchor !== "" && element.style.getPropertyValue("anchor-name").trim() === anchor,
      );
    if (!trigger) continue;

    const landing = (): "top" | "bottom" => {
      const triggerBox = trigger.getBoundingClientRect();
      popup.setAttribute("data-measuring", "");
      const { marginBlockStart, marginBlockEnd } = getComputedStyle(popup);
      const needed = popup.offsetHeight + Number.parseFloat(marginBlockStart) + Number.parseFloat(marginBlockEnd);
      popup.removeAttribute("data-measuring");
      const below = doc.documentElement.clientHeight - triggerBox.bottom;
      const above = triggerBox.top >= needed;
      return above && (popup.dataset.preferredSide === "top" || below < needed) ? "top" : "bottom";
    };

    const currentSide = (): "top" | "bottom" => {
      const popupBox = popup.getBoundingClientRect();
      const triggerBox = trigger.getBoundingClientRect();
      return popupBox.top + popupBox.height / 2 < triggerBox.top + triggerBox.height / 2 ? "top" : "bottom";
    };

    const pin = (): void => {
      const box = popup.getBoundingClientRect();
      const { transform } = getComputedStyle(popup);
      const slide = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      const place = {
        top: box.top - slide.m42,
        left: box.left - slide.m41,
        width: box.width,
        height: box.height,
      };
      for (const [name, value] of Object.entries(place)) {
        popup.style.setProperty(`--hpopup-pinned-${name}`, `${value}px`);
      }
      popup.setAttribute("data-pinned", "");
    };

    const unpin = (): void => {
      popup.removeAttribute("data-pinned");
      for (const name of ["top", "left", "width", "height"]) {
        popup.style.removeProperty(`--hpopup-pinned-${name}`);
      }
    };

    disposer.listen(popup, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.defaultPrevented) return;
      const opening = event.newState === "open";
      if (invoker) trigger.setAttribute("aria-expanded", String(opening));
      if (opening) unpin();

      if (!opening && popup.contains(doc.activeElement)) {
        popup.addEventListener(
          "toggle",
          (toggleRaw) => {
            const toggleEvent = toggleRaw as ToggleEvent;
            if (toggleEvent.newState !== "closed") return;
            if (doc.activeElement === doc.body || popup.contains(doc.activeElement)) trigger.focus();
          },
          { once: true },
        );
      }

      const side = opening ? landing() : currentSide();
      if (!opening) pin();
      if (popup.dataset.side === side) return;

      const transitions = popup.style.transitionProperty;
      popup.style.transitionProperty = getComputedStyle(popup)
        .transitionProperty.split(", ")
        .map((property) => (property === "transform" ? "--hpopup-held" : property))
        .join(", ");
      popup.dataset.side = side;
      popup.getBoundingClientRect();
      popup.style.transitionProperty = transitions;
    });
  }

  return disposer.dispose;
}
