import { Disposer, longestCssTime, queryAll, type Cleanup } from "./types.ts";

const boundDialogs = new WeakSet<HTMLDialogElement>();
const exits = new WeakMap<HTMLDialogElement, object>();
const submitGuardedDocs = new WeakMap<Document, { count: number; teardown: Cleanup }>();

/**
 * Closes a `.hdialog` or `.hdrawer` after its CSS exit transition completes.
 */
export function closeDialog(dialog: HTMLDialogElement, returnValue?: string): void {
  if (!dialog.open || exits.has(dialog)) return;
  const exit = {};
  exits.set(dialog, exit);
  dialog.setAttribute("data-closing", "");
  requestAnimationFrame(() => {
    const fading = dialog.getAnimations().map((animation) => animation.finished.catch(() => {}));
    const ms = longestCssTime(getComputedStyle(dialog).transitionDuration);
    const longest = new Promise<void>((resolve) => setTimeout(resolve, ms + 100));
    Promise.race([Promise.all(fading), longest]).then(() => {
      if (exits.get(dialog) !== exit) return;
      exits.delete(dialog);
      dialog.close(returnValue);
      dialog.removeAttribute("data-closing");
    });
  });
}

function stopExit(dialog: HTMLDialogElement): void {
  exits.delete(dialog);
  dialog.removeAttribute("data-closing");
}

function attachDialogSubmitGuard(doc: Document): Cleanup {
  const existing = submitGuardedDocs.get(doc);
  if (existing) {
    existing.count += 1;
    return () => {
      existing.count -= 1;
      if (existing.count <= 0) {
        existing.teardown();
        submitGuardedDocs.delete(doc);
      }
    };
  }
  const disposer = new Disposer();
  disposer.listen(doc, "submit", (rawEvent) => {
    const event = rawEvent as SubmitEvent;
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const submitter = event.submitter;
    const method =
      submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement
        ? submitter.hasAttribute("formmethod")
          ? submitter.formMethod
          : form.method
        : form.method;
    const dialog = form.closest<HTMLDialogElement>("dialog");
    if (event.defaultPrevented || method !== "dialog" || !dialog?.matches(".hdialog, .hdrawer")) return;
    event.preventDefault();
    const value =
      submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement
        ? submitter.hasAttribute("value")
          ? submitter.value
          : undefined
        : undefined;
    closeDialog(dialog, value);
  });
  const entry = { count: 1, teardown: disposer.dispose };
  submitGuardedDocs.set(doc, entry);
  return () => {
    entry.count -= 1;
    if (entry.count <= 0) {
      entry.teardown();
      submitGuardedDocs.delete(doc);
    }
  };
}

/**
 * Initializes smooth exit transitions on `.hdialog` and `.hdrawer` inside `root`
 * across Escape, backdrop clicks, `command="request-close"`, and `method="dialog"` forms.
 */
export function initDialog(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  disposer.add(attachDialogSubmitGuard(doc));

  for (const dialog of queryAll<HTMLDialogElement>(root, "dialog.hdialog, dialog.hdrawer")) {
    if (boundDialogs.has(dialog)) continue;
    boundDialogs.add(dialog);
    disposer.add(() => boundDialogs.delete(dialog));

    let requested: string | undefined;
    disposer.listen(dialog, "command", (rawEvent) => {
      const event = rawEvent as Event & { command?: string; source?: Element | null };
      if (event.command !== "request-close") return;
      const source = event.source;
      if (!source?.hasAttribute("value")) return;
      requested = source.getAttribute("value") ?? undefined;
      setTimeout(() => {
        requested = undefined;
      });
    });

    disposer.listen(dialog, "cancel", (event) => {
      const value = requested;
      requested = undefined;
      if (!event.cancelable || event.defaultPrevented) return;
      event.preventDefault();
      closeDialog(dialog, value);
    });

    disposer.listen(dialog, "beforetoggle", (rawEvent) => {
      const event = rawEvent as ToggleEvent;
      if (event.newState === "closed" && exits.has(dialog)) stopExit(dialog);
    });

    const observer = new MutationObserver(() => {
      if (!dialog.hasAttribute("data-closing")) exits.delete(dialog);
    });
    observer.observe(dialog, { attributes: true, attributeFilter: ["data-closing"] });
    disposer.observe(observer);
  }

  return disposer.dispose;
}
