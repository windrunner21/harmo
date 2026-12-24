import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundCommandMenus = new WeakSet<HTMLElement>();

interface ParsedShortcut {
  key: string;
  mod: boolean;
  control: boolean;
  meta: boolean;
  shift: boolean;
  alt: boolean;
}

const MODIFIERS = new Set(["Mod", "Control", "Meta", "Shift", "Alt"]);

function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || navigator.platform || navigator.userAgent);
}

function parseShortcut(keys: string): ParsedShortcut {
  const parts = keys.split("+");
  const key = parts.pop() || "+";
  for (const part of parts) {
    if (!MODIFIERS.has(part)) {
      throw new Error(`Invalid shortcut modifier "${part}" in "${keys}"`);
    }
  }
  const has = (name: string): boolean => parts.includes(name);
  return {
    key: key.toLowerCase(),
    mod: has("Mod"),
    control: has("Control"),
    meta: has("Meta"),
    shift: has("Shift"),
    alt: has("Alt"),
  };
}

function isTypingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select, [contenteditable]") !== null)
  );
}

function matchesShortcut(event: KeyboardEvent, keys: ParsedShortcut): boolean {
  if (event.key.toLowerCase() !== keys.key || event.altKey !== keys.alt) return false;
  if (keys.mod) {
    if (!event.metaKey && !event.ctrlKey) return false;
  } else if (event.ctrlKey !== keys.control || event.metaKey !== keys.meta) {
    return false;
  }
  const alone = !keys.mod && !keys.control && !keys.meta;
  if ((!alone || keys.shift) && event.shiftKey !== keys.shift) return false;
  return !alone || !isTypingIn(event.target);
}

function toAriaKeyShortcuts(keys: ParsedShortcut, apple: boolean): string {
  return [
    (keys.control || (keys.mod && !apple)) && "Control",
    (keys.meta || (keys.mod && apple)) && "Meta",
    keys.alt && "Alt",
    keys.shift && "Shift",
    keys.key.length === 1 ? keys.key.toUpperCase() : keys.key,
  ]
    .filter(Boolean)
    .join("+");
}

export interface CommandSelectDetail {
  option: HTMLElement;
  value: string;
}

/**
 * Initializes `.hcommand-menu` widgets inside `root` (both popup and `<dialog>`
 * modal variants):
 * - filters options by label, description, and `data-keywords` with
 *   `<mark class="hoption-match">` match highlighting,
 * - wires optional global shortcuts via `data-shortcut` (e.g. `"Mod+K"`, `"/"`),
 *   `data-apple-shortcut` on `.hkbd`, and `data-shortcut-switch`,
 * - works alongside `initListbox()` via `harmo:highlight` and dispatches
 *   cancelable `harmo:command` (`{ option, value }`) when an option is chosen.
 */
export function initCommandMenu(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const apple = isApplePlatform();

  for (const menu of queryAll<HTMLElement>(root, ".hcommand-menu:not([data-no-script])")) {
    if (boundCommandMenus.has(menu)) continue;
    const listbox = menu.querySelector<HTMLElement>(".hlistbox");
    const input = listbox?.id
      ? doc.querySelector<HTMLInputElement>(`input[role="combobox"][aria-controls="${CSS.escape(listbox.id)}"]`)
      : null;
    if (!listbox || !input) continue;

    boundCommandMenus.add(menu);
    disposer.add(() => boundCommandMenus.delete(menu));

    const dialog = menu instanceof HTMLDialogElement ? menu : null;
    const popup = dialog ? null : menu;
    const trigger = dialog?.id
      ? doc.querySelector<HTMLButtonElement>(`[commandfor="${CSS.escape(dialog.id)}"]`)
      : null;
    const empty = menu.querySelector<HTMLElement>(":scope > .hlistbox-empty");

    const options = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>(".hoption")];
    const groups = (): HTMLElement[] => [...listbox.querySelectorAll<HTMLElement>(".hoption-group")];
    const partsOf = (option: HTMLElement): HTMLElement[] => [
      ...option.querySelectorAll<HTMLElement>(".hoption-label, .hoption-description"),
    ];

    const originals = new WeakMap<HTMLElement, Node[]>();
    const snapshot = (part: HTMLElement): Node[] => {
      let saved = originals.get(part);
      if (!saved) {
        saved = [...part.childNodes].map((node) => node.cloneNode(true));
        originals.set(part, saved);
      }
      return saved;
    };

    const fullText = (part: HTMLElement): string =>
      snapshot(part)
        .map((node) => node.textContent ?? "")
        .join("");
    const isPlain = (part: HTMLElement): boolean => snapshot(part).every((node) => node.nodeType === Node.TEXT_NODE);
    const textOf = (option: HTMLElement): string =>
      [...partsOf(option).map(fullText), option.dataset.keywords ?? ""].join(" ").toLowerCase();

    const mark = (part: HTMLElement, typed: string): void => {
      if (!isPlain(part)) return;
      const full = fullText(part);
      const wanted = typed.trim().toLowerCase();
      const lower = full.toLowerCase();
      const at = wanted ? lower.indexOf(wanted) : -1;
      if (at < 0 || lower.length !== full.length) {
        if (part.children.length > 0) {
          part.replaceChildren(...snapshot(part).map((node) => node.cloneNode(true)));
        }
        return;
      }
      const match = doc.createElement("mark");
      match.className = "hoption-match";
      match.textContent = full.slice(at, at + wanted.length);
      part.replaceChildren(full.slice(0, at), match, full.slice(at + wanted.length));
    };

    const filter = (): boolean => {
      const wanted = input.value.trim().toLowerCase();
      const allOptions = options();
      for (const option of allOptions) {
        option.hidden = !textOf(option).includes(wanted);
      }
      for (const group of groups()) {
        group.hidden = !group.querySelector(".hoption:not([hidden])");
      }
      for (const option of allOptions) {
        for (const part of partsOf(option)) mark(part, input.value);
      }
      const none = allOptions.every((option) => option.hidden);
      if (empty) empty.textContent = none ? (input.dataset.emptyLabel ?? "") : "";
      return !none || empty !== null;
    };

    const highlight = (option: HTMLElement | null): void => {
      listbox.dispatchEvent(new CustomEvent("harmo:highlight", { detail: option }));
    };
    const first = (): HTMLElement | null =>
      listbox.querySelector<HTMLElement>('.hoption:not([aria-disabled="true"], [hidden], .hoption-group[hidden] .hoption)');

    const isOpen = (): boolean => (popup ? popup.matches(":popover-open") : Boolean(dialog?.open));
    const shows = (): boolean => !input.readOnly && filter();
    const show = (): void => {
      if (popup && !isOpen() && shows()) popup.showPopover();
    };
    const hide = (): void => {
      if (popup && isOpen()) popup.hidePopover();
    };
    const clear = (): void => {
      input.value = "";
      filter();
    };

    disposer.listen(input, "input", () => {
      const something = filter();
      if (popup && !something) hide();
      else if (popup && !isOpen()) show();
      else highlight(first());
    });

    if (popup) {
      disposer.listen(
        popup,
        "beforetoggle",
        (rawEvent) => {
          const event = rawEvent as ToggleEvent;
          if (event.target !== popup) return;
          if (event.newState === "open" && !shows()) event.preventDefault();
        },
        { capture: true },
      );
      disposer.listen(popup, "beforetoggle", (rawEvent) => {
        const event = rawEvent as ToggleEvent;
        if (event.defaultPrevented) return;
        input.setAttribute("aria-expanded", String(event.newState === "open"));
      });
      const roObserver = new MutationObserver(() => {
        if (input.readOnly) hide();
      });
      roObserver.observe(input, { attributes: true, attributeFilter: ["readonly"] });
      disposer.observe(roObserver);

      disposer.listen(popup, "mousedown", (event) => event.preventDefault());
      disposer.listen(input, "click", show);
      disposer.listen(input, "keydown", (event) => {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.key !== "Escape") return;
        if (isOpen()) {
          event.preventDefault();
          hide();
        } else if (input.value && !input.readOnly) {
          event.preventDefault();
          clear();
        }
      });
      disposer.listen(input, "blur", () => {
        hide();
        if (doc.hasFocus() && !input.readOnly) clear();
      });
    } else if (dialog) {
      disposer.listen(dialog, "close", clear);
    }

    if (input.parentElement) {
      disposer.listen(input.parentElement, "keydown", (event) => {
        if (event.target !== input || event.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") event.preventDefault();
      });
    }

    disposer.listen(listbox, "click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>(".hoption");
      if (!option || option.getAttribute("aria-disabled") === "true" || (popup && input.readOnly) || event.defaultPrevented) {
        return;
      }
      const value = option.dataset.value ?? (option.querySelector(".hoption-label")?.textContent ?? "").trim();
      const selectEvent = new CustomEvent<CommandSelectDetail>("harmo:command", {
        bubbles: true,
        cancelable: true,
        detail: { option, value },
      });
      if (!menu.dispatchEvent(selectEvent)) return;

      if (dialog) {
        const requestClose = (dialog as HTMLDialogElement & { requestClose?: () => void }).requestClose;
        if (typeof requestClose === "function") requestClose.call(dialog);
        else dialog.close();
      } else {
        clear();
        hide();
      }
    });

    const owner: HTMLElement = trigger ?? input;
    const shortcut = owner.dataset.shortcut;
    if (shortcut) {
      const keys = parseShortcut(shortcut);
      const kbd =
        owner === input
          ? input.parentElement?.querySelector<HTMLElement>(":scope > .hkbd") ?? null
          : trigger?.querySelector<HTMLElement>(".hkbd") ?? null;
      if (apple && kbd?.dataset.appleShortcut) {
        kbd.textContent = kbd.dataset.appleShortcut;
      }
      const toggleId = owner.dataset.shortcutSwitch ?? "";
      const toggle = toggleId ? (doc.getElementById(toggleId) as HTMLInputElement | null) : null;
      const isOn = (): boolean => toggle?.checked ?? true;
      const syncName = (): void => {
        if (isOn()) owner.setAttribute("aria-keyshortcuts", toAriaKeyShortcuts(keys, apple));
        else owner.removeAttribute("aria-keyshortcuts");
        if (kbd) kbd.hidden = !isOn();
      };
      if (toggle) disposer.listen(toggle, "change", syncName);
      syncName();

      disposer.listen(doc, "keydown", (event) => {
        if (event.defaultPrevented || event.repeat || event.isComposing || !isOn() || !matchesShortcut(event, keys)) {
          return;
        }
        if (input.disabled || trigger?.disabled || (trigger ?? input.parentElement)?.closest("[hidden]")) return;
        event.preventDefault();
        if (dialog?.hasAttribute("data-closing")) {
          dialog.removeAttribute("data-closing");
        } else if (dialog && !dialog.open) {
          dialog.showModal();
          return;
        }
        input.focus();
        input.select();
        show();
      });
    }
  }

  return disposer.dispose;
}
