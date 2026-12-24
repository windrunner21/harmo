import { redrawHighlight } from "./highlight.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundMentions = new WeakSet<HTMLElement>();

interface MentionListEntry {
  popup: HTMLElement;
  trigger: string;
  atStart: boolean;
  listbox: HTMLElement;
  options: () => HTMLElement[];
  pattern: RegExp;
}

interface ActiveToken {
  list: MentionListEntry;
  start: number;
  end: number;
  query: string;
}

export interface MentionSelectDetail {
  trigger: string;
  value: string;
  option: HTMLElement;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function patternOf(lists: MentionListEntry[]): string {
  return (
    lists
      .map((list) => ({
        ...list,
        values: list
          .options()
          .map((option) => option.dataset.value ?? "")
          .filter(Boolean),
      }))
      .filter((list) => list.values.length > 0)
      .sort((a, b) => b.trigger.length - a.trigger.length)
      .map(({ trigger, values, atStart }) => {
        const names = [...values]
          .sort((a, b) => b.length - a.length)
          .map(escapeRegex)
          .join("|");
        return `${atStart ? "^" : "(?<!\\S)"}(${escapeRegex(trigger)}(?:${names}))(?=$|[\\s\\p{P}\\p{S}])(?![_-])`;
      })
      .join("|") || "(?!)"
  );
}

function searchTextOf(option: HTMLElement): string {
  return [...option.querySelectorAll(".hoption-label, .hoption-description")]
    .map((part) => (part.textContent ?? "").trim())
    .join(" ")
    .toLowerCase();
}

/**
 * Initializes `.hmentions` widgets inside `root`:
 * - supports one or more trigger popups (`data-trigger` defaulting to `"@"`,
 *   optional `data-at-start`, and option `data-value`),
 * - filters options on typing/caret movement and coordinates with `initListbox()`
 *   via `harmo:highlight`,
 * - inserts chosen mentions on click, Enter, or Tab and dispatches `harmo:mention`,
 * - updates any `.htextarea-highlight-backdrop` / `.hinput-highlight-backdrop`
 *   pattern automatically and triggers `harmo:redraw`.
 */
export function initMentions(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const wrapper of queryAll<HTMLElement>(root, ".hmentions")) {
    if (boundMentions.has(wrapper)) continue;
    const field = wrapper.querySelector<HTMLInputElement | HTMLTextAreaElement>(".htextarea, .hinput");
    if (!field) continue;

    const lists: MentionListEntry[] = [];
    for (const popup of wrapper.querySelectorAll<HTMLElement>(":scope > .hpopup")) {
      const listbox = popup.querySelector<HTMLElement>(".hlistbox");
      if (!listbox) continue;
      const trigger = popup.dataset.trigger ?? "@";
      const atStart = popup.hasAttribute("data-at-start");
      lists.push({
        popup,
        trigger,
        atStart,
        listbox,
        options: () => [...popup.querySelectorAll<HTMLElement>(".hoption")],
        pattern: new RegExp(atStart ? `^${escapeRegex(trigger)}(\\S*)$` : `(?:^|\\s)${escapeRegex(trigger)}(\\S*)$`),
      });
    }
    if (lists.length === 0) continue;

    boundMentions.add(wrapper);
    disposer.add(() => boundMentions.delete(wrapper));

    const singleLine = field.matches(".hinput");
    let token: ActiveToken | null = null;
    let dismissed = false;

    const openList = (): MentionListEntry | undefined => lists.find((list) => list.popup.matches(":popover-open"));

    const tokenHere = (): ActiveToken | null => {
      const position = field.selectionStart ?? field.value.length;
      const before = field.value.slice(0, position);
      let found: ActiveToken | null = null;
      for (const list of lists) {
        const match = list.pattern.exec(before);
        if (!match) continue;
        const query = match[1] ?? "";
        const start = position - query.length - list.trigger.length;
        const nearer =
          !found || start > found.start || (start === found.start && list.trigger.length > found.list.trigger.length);
        if (nearer) found = { list, start, end: position, query: query.toLowerCase() };
      }
      return found;
    };

    const follow = (): void => {
      token = tokenHere();
      for (const list of lists) {
        const mine = token?.list === list;
        const options = list.options();
        for (const option of options) {
          option.hidden = mine && token !== null && !searchTextOf(option).includes(token.query);
        }
        const shows = mine && !dismissed && options.some((option) => !option.hidden);
        const open = list.popup.matches(":popover-open");
        if (shows && !open) {
          if (list.listbox.id) field.setAttribute("aria-controls", list.listbox.id);
          list.popup.showPopover();
        }
        if (!shows && open) list.popup.hidePopover();
        if (shows) {
          list.listbox.dispatchEvent(
            new CustomEvent("harmo:highlight", { detail: options.find((option) => !option.hidden) ?? null }),
          );
        }
      }
    };

    const choose = (list: MentionListEntry, option: HTMLElement): void => {
      const here = tokenHere();
      token = null;
      if (list.popup.matches(":popover-open")) list.popup.hidePopover();
      if (!here || here.list !== list) return;
      const value = option.dataset.value ?? (option.querySelector(".hoption-label")?.textContent ?? "").trim();
      const inserted = `${list.trigger}${value} `;
      field.value = field.value.slice(0, here.start) + inserted + field.value.slice(here.end);
      const caret = here.start + inserted.length;
      field.setSelectionRange(caret, caret);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      wrapper.dispatchEvent(
        new CustomEvent<MentionSelectDetail>("harmo:mention", {
          bubbles: true,
          detail: { trigger: list.trigger, value, option },
        }),
      );
    };

    disposer.listen(field, "input", () => {
      dismissed = false;
      follow();
    });

    const moved = (): void => {
      const here = tokenHere();
      if (here?.list !== token?.list || here?.start !== token?.start || here?.end !== token?.end) follow();
    };
    disposer.listen(field, "keyup", moved);
    disposer.listen(field, "click", moved);
    disposer.listen(field, "blur", () => {
      dismissed = true;
      openList()?.popup.hidePopover();
    });

    disposer.listen(
      field,
      "keydown",
      (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        const open = openList();
        if (!open) {
          if (!singleLine || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
          dismissed = false;
          follow();
          if (openList()) event.preventDefault();
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          dismissed = true;
          open.popup.hidePopover();
        } else if (event.key === "Tab" && !event.shiftKey) {
          const activeId = field.getAttribute("aria-activedescendant") ?? "";
          const active = activeId ? doc.getElementById(activeId) : null;
          if (!active || !open.listbox.contains(active)) return;
          event.preventDefault();
          choose(open, active);
        }
      },
      { capture: true },
    );

    const backdrop = wrapper.querySelector<HTMLElement>(".htextarea-highlight-backdrop, .hinput-highlight-backdrop");
    const repattern = (): void => {
      if (!backdrop) return;
      backdrop.dataset.pattern = patternOf(lists);
      backdrop.dataset.flags = "iu";
      redrawHighlight(field);
    };
    repattern();

    const changed = new MutationObserver(() => {
      repattern();
      if (doc.activeElement === field) follow();
    });
    for (const list of lists) {
      changed.observe(list.listbox, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-value"],
      });
    }
    disposer.observe(changed);

    for (const list of lists) {
      disposer.listen(list.listbox, "click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const option = target?.closest<HTMLElement>(".hoption");
        if (option && option.getAttribute("aria-disabled") !== "true") choose(list, option);
      });
      disposer.listen(list.popup, "mousedown", (event) => event.preventDefault());
    }
  }

  return disposer.dispose;
}
