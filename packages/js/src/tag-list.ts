import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundTagLists = new WeakSet<HTMLElement>();

function countFitting(
  list: HTMLElement,
  items: HTMLElement[],
  more: HTMLElement,
  keepMore: boolean,
  textFor: (count: number) => string,
): number {
  const before = items.map((item) => item.hidden);
  const moreBefore = more.hidden;
  for (const item of items) item.hidden = false;
  more.hidden = true;

  const available = list.clientWidth + 0.5;
  const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
  const widths = items.map((item) => item.getBoundingClientRect().width);
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(items.length - 1, 0);

  let count = items.length;
  if (keepMore || total > available) {
    const button = more.querySelector<HTMLElement>(".htag-list-count");
    const prevText = button?.textContent ?? "";
    more.hidden = false;
    const starts = [0];
    for (const width of widths) starts.push((starts.at(-1) ?? 0) + width + gap);
    count = 0;
    while (count < items.length - 1 && (starts[count + 1] ?? 0) <= available) count += 1;
    while (count > 0) {
      if (button) button.textContent = textFor(items.length - count);
      if ((starts[count] ?? 0) + more.getBoundingClientRect().width <= available) break;
      count -= 1;
    }
    if (button) button.textContent = prevText;
  }

  items.forEach((item, index) => {
    item.hidden = before[index] ?? false;
  });
  more.hidden = moreBefore;
  return Math.max(count, 0);
}

function scrollToEnd(list: HTMLElement): void {
  const rtl = getComputedStyle(list).direction === "rtl";
  list.scrollTo({ left: rtl ? -list.scrollWidth : list.scrollWidth });
}

function copyTagForTooltip(item: HTMLElement): Element | null {
  const first = item.firstElementChild;
  if (!first) return null;
  const tag = first.cloneNode(true) as Element;
  for (const remove of tag.querySelectorAll(".htag-remove")) remove.remove();
  for (const element of [tag, ...tag.querySelectorAll("[id]")]) element.removeAttribute("id");
  return tag;
}

/**
 * Initializes `.htag-list` elements inside `root`:
 * - measures overflowing tags via `ResizeObserver` and collapses them into
 *   `.htag-list-more` (`+N`) with localized plural templates (`data-more-text`,
 *   `data-more-text-one`, `data-more-label`, `data-more-label-one`, etc.),
 * - mirrors hidden tags into `.htag-list-rest` inside the tooltip,
 * - shows all tags in a scrolling row while inside a focused `.hcombobox`,
 * - pins the `+N` tooltip on click/tap when outside a Combobox.
 */
export function initTagList(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const win = doc.defaultView ?? window;

  for (const list of queryAll<HTMLElement>(root, ".htag-list")) {
    if (boundTagLists.has(list)) continue;
    const more = list.querySelector<HTMLElement>(":scope > .htag-list-more");
    if (!more) continue;
    const button = more.querySelector<HTMLElement>(".htag-list-count");
    const rest = more.querySelector<HTMLElement>(".htag-list-rest");
    if (!button || !rest) continue;

    boundTagLists.add(list);
    disposer.add(() => boundTagLists.delete(list));

    const lang = list.closest<HTMLElement>("[lang]")?.lang || undefined;
    const plural = new Intl.PluralRules(lang);
    const write = (hook: string, count: number): string => {
      const form = plural.select(count);
      const specificKey = hook + form.charAt(0).toUpperCase() + form.slice(1);
      const template = list.dataset[specificKey] ?? list.dataset[hook] ?? "+{count}";
      return template.replace("{count}", count.toLocaleString(lang));
    };
    const text = (count: number): string => write("moreText", count);
    const label = (count: number): string => write("moreLabel", count);

    const field = list.closest<HTMLElement>(".hcombobox");
    const items = (): HTMLElement[] =>
      [...list.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child !== more);

    let editing = false;
    let holding = false;
    let length = items().length;

    const update = (): void => {
      const all = items();
      const nowEditing = field?.matches(":focus-within") ?? false;
      const keepMore = holding && more.contains(doc.activeElement);
      const count = nowEditing ? all.length : countFitting(list, all, more, keepMore, text);
      all.forEach((item, index) => {
        item.hidden = index >= count;
      });
      const hidden = all.slice(count);
      more.hidden = hidden.length === 0;
      button.textContent = hidden.length > 0 ? text(hidden.length) : "";
      if (hidden.length > 0) button.setAttribute("aria-label", label(hidden.length));
      else button.removeAttribute("aria-label");

      const nodes: (string | Node)[] = [];
      hidden.forEach((item, index) => {
        const copy = copyTagForTooltip(item);
        if (!copy) return;
        if (index > 0) nodes.push(" ");
        nodes.push(copy);
      });
      rest.replaceChildren(...nodes);

      if (nowEditing && (!editing || all.length > length)) scrollToEnd(list);
      editing = nowEditing;
      length = all.length;
    };

    const resized = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    if (resized) disposer.observe(resized);
    const watch = (): void => {
      if (!resized) return;
      resized.observe(list);
      if (list.parentElement) resized.observe(list.parentElement);
      for (const item of items()) resized.observe(item);
    };

    const mutObserver = new MutationObserver((records) => {
      if (records.every((record) => more.contains(record.target))) return;
      watch();
      update();
    });
    mutObserver.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class", "data-variant"],
    });
    disposer.observe(mutObserver);

    if (field) {
      disposer.listen(field, "focusin", update);
      disposer.listen(field, "focusout", update);
    }

    disposer.listen(more, "focusin", () => {
      holding = true;
    });
    disposer.listen(more, "focusout", (event) => {
      const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      if (more.contains(next)) return;
      holding = false;
      update();
    });

    disposer.listen(list, "focusin", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      target?.closest(".htag-list > li")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });

    watch();
    update();

    const trigger = more.querySelector<HTMLElement>(".htooltip-trigger");
    if (!field && trigger) {
      const unpin = (): void => trigger.removeAttribute("data-open");
      disposer.listen(button, "click", () => trigger.toggleAttribute("data-open"));
      disposer.listen(trigger, "focusout", unpin);
      disposer.listen(win, "pointerdown", (event) => {
        const target = event.target instanceof Node ? event.target : null;
        if (!trigger.contains(target)) unpin();
      });
      disposer.listen(win, "keydown", (event) => {
        if (event.key === "Escape") unpin();
      });
    }
  }

  return disposer.dispose;
}
