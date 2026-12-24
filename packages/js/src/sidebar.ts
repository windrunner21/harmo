import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundSidebars = new WeakSet<HTMLElement>();

export interface SidebarCollapseDetail {
  collapsed: boolean;
}

/**
 * Initializes `.hsidebar` elements inside `root`:
 * - wires `.hsidebar-toggle-button` to toggle `data-collapsed` and update its
 *   tooltip label via `data-expand-label` / `data-collapse-label`,
 * - closes open `.hsidebar-sub` groups when collapsing,
 * - manages hover, click, outside-press, focusout, and Escape flyout behavior
 *   for `.hsidebar-sub` `<details>` groups while collapsed,
 * - dispatches `harmo:collapse` (`{ collapsed }`) on toggle.
 */
export function initSidebar(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const sidebar of queryAll<HTMLElement>(root, ".hsidebar")) {
    if (boundSidebars.has(sidebar)) continue;
    boundSidebars.add(sidebar);
    disposer.add(() => boundSidebars.delete(sidebar));

    const collapsed = (): boolean => sidebar.hasAttribute("data-collapsed");
    const groups = (): HTMLDetailsElement[] => [...sidebar.querySelectorAll<HTMLDetailsElement>(".hsidebar-sub")];
    const closeAll = (): void => {
      for (const group of groups()) group.open = false;
    };

    const button = sidebar.querySelector<HTMLButtonElement>(":scope > .hsidebar-toggle > .hsidebar-toggle-button");
    if (button) {
      const tipId = button.getAttribute("aria-labelledby");
      const tip = tipId ? doc.getElementById(tipId) : null;
      disposer.listen(button, "click", () => {
        const next = !collapsed();
        sidebar.toggleAttribute("data-collapsed", next);
        if (tip) {
          const text = next ? button.dataset.expandLabel : button.dataset.collapseLabel;
          if (text) tip.textContent = text;
        }
        sidebar.dispatchEvent(
          new CustomEvent<SidebarCollapseDetail>("harmo:collapse", { bubbles: true, detail: { collapsed: next } }),
        );
      });
    }

    const collapseObserver = new MutationObserver(() => {
      if (collapsed()) closeAll();
    });
    collapseObserver.observe(sidebar, { attributes: true, attributeFilter: ["data-collapsed"] });
    disposer.observe(collapseObserver);

    const hovered = new WeakSet<HTMLDetailsElement>();
    const focusInLinks = (group: HTMLDetailsElement): boolean =>
      Boolean(group.querySelector(":scope > .hsidebar-sub-list")?.contains(doc.activeElement));

    for (const group of groups()) {
      const item = group.parentElement;
      const summary = group.querySelector<HTMLElement>(":scope > summary");
      if (!item || !summary) continue;

      disposer.listen(item, "pointerenter", (event) => {
        if (!collapsed() || event.pointerType !== "mouse" || group.open) return;
        if (groups().some((other) => other.open && focusInLinks(other))) return;
        group.open = true;
        hovered.add(group);
      });

      disposer.listen(item, "pointerleave", (event) => {
        if (event.pointerType !== "mouse" || !hovered.has(group)) return;
        hovered.delete(group);
        if (!group.contains(doc.activeElement)) group.open = false;
      });

      disposer.listen(group, "toggle", () => {
        if (!group.open) hovered.delete(group);
        if (!collapsed() || !group.open) return;
        for (const other of groups()) {
          if (other === group || !other.open) continue;
          hovered.delete(other);
          other.open = false;
        }
      });

      disposer.listen(summary, "click", (event) => {
        if (!hovered.has(group)) return;
        event.preventDefault();
        hovered.delete(group);
      });

      disposer.listen(group, "focusout", (event) => {
        const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
        if (collapsed() && group.open && !group.contains(next)) group.open = false;
      });
    }

    disposer.listen(win, "pointerdown", (event) => {
      if (!collapsed()) return;
      const target = event.target instanceof Node ? event.target : null;
      for (const group of groups()) {
        if (group.open && !group.parentElement?.contains(target)) group.open = false;
      }
    });

    disposer.listen(sidebar, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLElement>(".hsidebar-sub-item");
      if (!link || !collapsed()) return;
      const group = link.closest<HTMLDetailsElement>(".hsidebar-sub");
      if (!group) return;
      const inside = focusInLinks(group);
      hovered.delete(group);
      group.open = false;
      if (inside) group.querySelector<HTMLElement>(":scope > summary")?.focus();
    });

    disposer.listen(win, "keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || !collapsed()) return;
      const target = event.target instanceof Element ? event.target : null;
      const layer = target?.closest("dialog[open], :popover-open") ?? null;
      if (layer && !layer.contains(sidebar)) return;
      const group = groups().find((each) => each.open);
      if (!group) return;
      event.preventDefault();
      const inside = group.contains(doc.activeElement);
      group.open = false;
      if (inside) group.querySelector<HTMLElement>(":scope > summary")?.focus();
    });
  }

  return disposer.dispose;
}
