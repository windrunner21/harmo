import { redrawHighlight } from "./highlight.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundComposers = new WeakSet<HTMLElement>();
const composerState = new WeakMap<HTMLElement, { setReplying: (replying: boolean) => void }>();

export interface ComposerSubmitDetail {
  text: string;
  files: HTMLElement[];
}

/**
 * Sets or clears the replying / streaming state on an initialized `.hcomposer`,
 * disabling Send or switching it to a Stop button (when `.hcomposer-send-icons`
 * is present) with `data-stopping`, `type="button"`, and `data-stop-label`.
 */
export function setComposerReplying(composer: HTMLElement, replying: boolean): void {
  composerState.get(composer)?.setReplying(replying);
}

/**
 * Initializes `.hcomposer` chat input forms inside `root`:
 * - keeps the Send button disabled while empty (neither text nor `.hfile-list` rows),
 * - submits on Enter (Shift+Enter inserts newline; ignored during IME or open `.hpopup`),
 * - wires the paperclip attach button and pasted files to dispatch `harmo:files`,
 * - dispatches cancelable `harmo:submit` (`{ text, files }`) on send and clears
 *   the textarea unless prevented,
 * - dispatches `harmo:stop` when clicking the Stop button while replying.
 */
export function initComposer(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();

  for (const composer of queryAll<HTMLElement>(root, ".hcomposer:not([data-no-script])")) {
    if (boundComposers.has(composer)) continue;
    const box = composer.querySelector<HTMLElement>(".hcomposer-box");
    const field = box?.querySelector<HTMLTextAreaElement>(".htextarea") ?? null;
    const send =
      box?.querySelector<HTMLButtonElement>(":scope > .htooltip-trigger:last-child > .hbutton") ??
      box?.querySelector<HTMLButtonElement>('button[type="submit"].hbutton') ??
      null;
    if (!box || !field || !send) continue;

    boundComposers.add(composer);
    disposer.add(() => {
      boundComposers.delete(composer);
      composerState.delete(composer);
    });

    const sendTip = send.parentElement?.querySelector<HTMLElement>(".htooltip") ?? null;
    const sendLabel = send.dataset.sendLabel ?? sendTip?.textContent ?? "";
    const stopLabel = send.dataset.stopLabel ?? "";
    const stoppable = send.querySelector(".hcomposer-send-icons") !== null;
    const files = box.querySelector<HTMLElement>(":scope > .hfile-list");
    const picker = composer.querySelector<HTMLInputElement>(':scope > input[type="file"]');
    const attach = box.querySelector<HTMLButtonElement>(":scope > .hcomposer-attach .hbutton");
    const conversation = composer.parentElement?.querySelector<HTMLElement>(".hconversation") ?? null;

    let replying = false;

    const rows = (): HTMLElement[] =>
      files
        ? [...files.children].filter(
            (row): row is HTMLElement => row instanceof HTMLElement && !row.hasAttribute("data-leaving"),
          )
        : [];
    const written = (): boolean => field.value.trim() !== "" || rows().length > 0;

    const update = (): void => {
      send.disabled = replying ? !stoppable : !written();
      if (stoppable) {
        send.toggleAttribute("data-stopping", replying);
        send.type = replying ? "button" : "submit";
        if (sendTip && (replying ? stopLabel : sendLabel)) {
          sendTip.textContent = replying ? stopLabel : sendLabel;
        }
      }
      if (files) files.hidden = rows().length === 0;
    };

    composerState.set(composer, {
      setReplying: (next) => {
        replying = next;
        update();
      },
    });

    const submit = (): void => {
      if (replying || !written()) return;
      const text = field.value.trim();
      const attached = rows();
      const event = new CustomEvent<ComposerSubmitDetail>("harmo:submit", {
        bubbles: true,
        cancelable: true,
        detail: { text, files: attached },
      });
      if (!composer.dispatchEvent(event)) return;
      field.value = "";
      redrawHighlight(field);
      update();
    };

    if (conversation) {
      disposer.listen(conversation, "harmo:jump", () => field.focus());
    }

    disposer.listen(composer, "submit", (event) => {
      event.preventDefault();
      submit();
      field.focus();
    });

    disposer.listen(send, "click", () => {
      if (!replying || !stoppable) return;
      replying = false;
      update();
      composer.dispatchEvent(new CustomEvent("harmo:stop", { bubbles: true }));
      field.focus();
    });

    disposer.listen(field, "input", update);

    disposer.listen(field, "keydown", (event) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (composer.querySelector(".hpopup:popover-open")) return;
      if (event.key !== "Enter" || event.shiftKey) return;
      event.preventDefault();
      submit();
      field.focus();
    });

    if (files) {
      const filesObserver = new MutationObserver(update);
      filesObserver.observe(files, { childList: true, subtree: true, attributeFilter: ["data-leaving"] });
      disposer.observe(filesObserver);

      const hand = (picked: File[]): void => {
        if (picked.length === 0) return;
        files.dispatchEvent(new CustomEvent("harmo:files", { bubbles: true, detail: { files: picked } }));
      };

      if (attach && picker) {
        disposer.listen(attach, "click", () => picker.click());
      }
      if (picker) {
        disposer.listen(picker, "change", () => {
          hand(picker.files ? [...picker.files] : []);
          picker.value = "";
          field.focus();
        });
      }
      disposer.listen(field, "paste", (event) => {
        const pasted = event.clipboardData?.files ? [...event.clipboardData.files] : [];
        if (pasted.length === 0) return;
        event.preventDefault();
        hand(pasted);
      });
    }

    update();
  }

  return disposer.dispose;
}
