import { Disposer, prefersReducedMotion, queryAll, type Cleanup } from "./types.ts";

const boundConversations = new WeakSet<HTMLElement>();

/**
 * Initializes `.hconversation` message scrollers inside `root`:
 * - stays pinned to the bottom as messages are added, streamed, or resized,
 * - reveals `.hconversation-latest` (`data-open`) once scrolled > 32px above the end,
 * - smoothly jumps back to latest on click (respecting `prefers-reduced-motion`)
 *   and dispatches `harmo:jump`,
 * - re-pins automatically when a user message (`.hmessage[data-from="user"]`) arrives.
 */
export function initConversation(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const conversation of queryAll<HTMLElement>(root, ".hconversation")) {
    if (boundConversations.has(conversation)) continue;
    const list = conversation.querySelector<HTMLElement>(".hconversation-list");
    const latest = conversation.querySelector<HTMLElement>(".hconversation-latest");
    if (!list) continue;

    boundConversations.add(conversation);
    disposer.add(() => boundConversations.delete(conversation));

    let atEnd = true;
    let jumping = false;
    let lastTop = conversation.scrollTop;

    const motion = (): ScrollBehavior => (prefersReducedMotion() ? "instant" : "smooth");
    const away = (value: boolean): void => {
      latest?.toggleAttribute("data-open", value);
    };

    const follow = (): void => {
      if (!atEnd) return;
      if (jumping) conversation.scrollTo({ top: conversation.scrollHeight, behavior: motion() });
      else conversation.scrollTop = conversation.scrollHeight;
    };

    const placed = (): void => {
      const top = conversation.scrollTop;
      const near = conversation.scrollHeight - top - conversation.clientHeight < 32;
      if (jumping && !near && top >= lastTop) {
        lastTop = top;
        return;
      }
      jumping = false;
      lastTop = top;
      atEnd = near;
      away(!atEnd);
    };

    disposer.listen(conversation, "scroll", placed, { passive: true });
    disposer.listen(conversation, "scrollend", () => {
      if (!jumping) return;
      jumping = false;
      placed();
    });

    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"] as const) {
      disposer.listen(
        conversation,
        type,
        (event) => {
          const target = event.target instanceof Element ? event.target : null;
          if (!target?.closest(".hconversation-latest")) jumping = false;
        },
        { passive: true },
      );
    }

    if (typeof ResizeObserver === "function") {
      const resizes = new ResizeObserver(follow);
      resizes.observe(conversation);
      resizes.observe(list);
      disposer.observe(resizes);
    }

    const observer = new MutationObserver((records) => {
      const sent = records.some(
        (record) =>
          record.target === list &&
          [...record.addedNodes].some((node) => node instanceof Element && node.matches('.hmessage[data-from="user"]')),
      );
      if (sent) {
        atEnd = true;
        away(false);
      }
      follow();
    });
    observer.observe(list, { childList: true, subtree: true, characterData: true });
    disposer.observe(observer);

    const latestButton = latest?.querySelector<HTMLElement>(".hbutton");
    if (latestButton) {
      disposer.listen(latestButton, "click", () => {
        jumping = true;
        atEnd = true;
        away(false);
        conversation.scrollTo({ top: conversation.scrollHeight, behavior: motion() });
        conversation.dispatchEvent(new CustomEvent("harmo:jump", { bubbles: true }));
      });
    }

    follow();
  }

  return disposer.dispose;
}
