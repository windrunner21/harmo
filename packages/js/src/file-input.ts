import { changeButtonWidth } from "./button.ts";
import { watchFileDrop } from "./drag-files.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

const boundFileInputs = new WeakSet<HTMLElement>();

const PATHS = {
  arrow: "M12 16V10M12 10L9 12M12 10L15 12",
  check: "M9 13L11 15L15 11",
} as const;

function createMark(doc: Document, name: "arrow" | "check"): SVGPathElement {
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("class", `hfile-input-${name}`);
  path.setAttribute("d", PATHS[name]);
  if (name === "check") {
    path.setAttribute("pathLength", "1");
    path.setAttribute("data-new", "");
  }
  return path;
}

/**
 * Initializes `.hfile-input` elements inside `root`:
 * - shows the chosen filename or avatar preview (`data-variant="avatar"`),
 * - validates optional `data-accept-image`, `data-accept-ending`, `data-max-bytes`,
 *   and `data-max-files` constraints using consumer-provided messages (`data-wrong-type-label`,
 *   `data-too-large-label`, `data-too-many-label`),
 * - wires the remove button, form reset, and drag-and-drop (when `data-variant` is present),
 * - dispatches `harmo:files` (`{ files }`) when valid files are accepted or cleared.
 */
export function initFileInput(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  const doc = root instanceof Document ? root : root.ownerDocument ?? document;

  for (const host of queryAll<HTMLElement>(root, ".hfile-input")) {
    if (boundFileInputs.has(host)) continue;
    const input = host.querySelector<HTMLInputElement>(".hfile-input-control");
    if (!input) continue;

    boundFileInputs.add(host);
    disposer.add(() => boundFileInputs.delete(host));

    const avatar = host.dataset.variant === "avatar";
    const initialTextEl = host.querySelector<HTMLElement>(avatar ? ".hfile-input-heading" : ".hbutton-label");
    const button = host.querySelector<HTMLElement>("label.hbutton");
    const circle = host.querySelector<HTMLElement>(".havatar");
    const remove = host.querySelector<HTMLButtonElement>("button.hbutton");
    const next = host.nextElementSibling;
    const error = next?.classList.contains("herror")
      ? (next as HTMLElement)
      : host.parentElement?.querySelector<HTMLElement>(":scope > .herror") ?? null;

    const chooseLabel = host.dataset.chooseLabel ?? (initialTextEl?.textContent ?? "");
    const attached = !remove || remove.hidden ? null : (initialTextEl?.textContent ?? null);
    const attachedPicture = circle?.querySelector("img")?.getAttribute("src") ?? null;

    let objectUrl: string | null = null;
    const current: { text: HTMLElement | null } = { text: initialTextEl };

    const revoke = (): void => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };
    disposer.add(revoke);

    const showPicture = (src: string | null): void => {
      if (!circle) return;
      const old = circle.querySelector<HTMLImageElement>("img");
      if (src) {
        const picture = doc.createElement("img");
        picture.className = "hfile-input-preview";
        picture.alt = "";
        picture.src = src;
        picture.dataset.new = "";
        old?.remove();
        circle.append(picture);
      } else if (old) {
        old.dataset.leaving = "";
        const animations = typeof old.getAnimations === "function" ? old.getAnimations() : [];
        if (animations.length === 0) {
          old.remove();
        } else {
          Promise.all(animations.map((exit) => exit.finished)).then(
            () => old.remove(),
            () => {},
          );
        }
      }

      if (current.text?.hasAttribute("data-stacked")) {
        const [choosing, changing] = current.text.children;
        choosing?.toggleAttribute("data-inactive", Boolean(src));
        changing?.toggleAttribute("data-inactive", !src);
      }
      if (remove) {
        remove.dataset.new = "";
        remove.hidden = !src;
      }
    };

    const showNameFrom = (label: HTMLElement | null, name: string | null): void => {
      if (!label) return;
      const update = (): void => {
        const replacement = label.cloneNode() as HTMLElement;
        replacement.textContent = name ?? chooseLabel;
        replacement.dataset.new = "";
        if (name === null) replacement.removeAttribute("title");
        else replacement.title = name;
        label.replaceWith(replacement);
        current.text = replacement;
        host
          .querySelector(".hfile-input-arrow, .hfile-input-check")
          ?.replaceWith(createMark(doc, name === null ? "arrow" : "check"));
        if (remove) {
          remove.dataset.new = "";
          remove.hidden = name === null;
        }
      };
      if (button) changeButtonWidth(button, update);
      else update();
    };

    const show = (file: File | null): void => {
      revoke();
      if (!avatar) {
        showNameFrom(current.text, file?.name ?? null);
        return;
      }
      objectUrl = file ? URL.createObjectURL(file) : null;
      showPicture(objectUrl);
    };

    const say = (messages: string | string[]): void => {
      if (!error) return;
      const lines = (Array.isArray(messages) ? messages : [messages]).filter(Boolean);
      if (lines.length > 0) {
        input.setAttribute("aria-invalid", "true");
        error.replaceChildren(
          ...lines.flatMap((line, index) => (index > 0 ? [doc.createElement("br"), line] : [line])),
        );
        error.hidden = false;
        return;
      }
      input.removeAttribute("aria-invalid");
      error.hidden = true;
      const animations = typeof error.getAnimations === "function" ? error.getAnimations() : [];
      if (animations.length === 0) {
        error.textContent = "";
      } else {
        Promise.all(animations.map((animation) => animation.finished)).then(
          () => {
            if (error.hidden) error.textContent = "";
          },
          () => {},
        );
      }
    };

    const problem = (file: File): string => {
      const { acceptImage, acceptEnding, maxBytes, wrongTypeLabel, tooLargeLabel } = host.dataset;
      if (acceptImage !== undefined && !file.type.startsWith("image/")) {
        return (wrongTypeLabel ?? "").replace("{name}", file.name);
      }
      if (acceptEnding) {
        const endings = acceptEnding
          .split(",")
          .map((part) => part.trim().toLowerCase())
          .filter(Boolean);
        const lower = file.name.toLowerCase();
        if (endings.length > 0 && !endings.some((ending) => lower.endsWith(ending))) {
          return (wrongTypeLabel ?? "").replace("{name}", file.name);
        }
      }
      if (maxBytes && file.size > Number(maxBytes)) {
        return (tooLargeLabel ?? "").replace("{name}", file.name);
      }
      return "";
    };

    const takeMany = (): void => {
      const { maxFiles, tooManyLabel } = host.dataset;
      const container = host.closest("[data-files]") ?? host.parentElement;
      const held = container?.querySelectorAll(".hfile-list > :not([data-leaving])").length ?? 0;
      const messages = new Set<string>();
      const accepted: File[] = [];
      for (const file of input.files ?? []) {
        const msg = maxFiles && held + accepted.length >= Number(maxFiles) ? (tooManyLabel ?? "") : problem(file);
        if (msg) messages.add(msg);
        else accepted.push(file);
      }
      say([...messages]);
      input.value = "";
      if (accepted.length > 0) {
        host.dispatchEvent(new CustomEvent("harmo:files", { bubbles: true, detail: { files: accepted } }));
      }
    };

    disposer.listen(input, "change", () => {
      if (input.multiple) {
        takeMany();
        return;
      }
      const file = input.files?.[0] ?? null;
      const msg = file ? problem(file) : "";
      say(msg);
      if (msg) input.value = "";
      const accepted = msg ? null : file;
      show(accepted);
      host.dispatchEvent(
        new CustomEvent("harmo:files", { bubbles: true, detail: { files: accepted ? [accepted] : [] } }),
      );
    });

    if (remove) {
      disposer.listen(remove, "click", () => {
        input.value = "";
        say("");
        show(null);
        input.focus();
        host.dispatchEvent(new CustomEvent("harmo:files", { bubbles: true, detail: { files: [] } }));
      });
    }

    disposer.listen(
      doc,
      "reset",
      (event) => {
        if (event.target !== input.form) return;
        setTimeout(() => {
          if (event.defaultPrevented) return;
          say("");
          revoke();
          const picture = circle?.querySelector("img:not([data-leaving])")?.getAttribute("src") ?? null;
          if (avatar && picture !== attachedPicture) showPicture(attachedPicture);
          else if (!avatar && !input.multiple && current.text?.getAttribute("title") !== attached) {
            showNameFrom(current.text, attached);
          }
        });
      },
      true,
    );

    if (host.dataset.variant) {
      disposer.add(
        watchFileDrop(host, {
          show: (state) => {
            if (state) host.dataset.dragging = state;
            else delete host.dataset.dragging;
          },
          take: (dropped) => {
            if (typeof DataTransfer === "function") {
              const chosen = new DataTransfer();
              for (const file of input.multiple ? dropped : dropped.slice(0, 1)) chosen.items.add(file);
              input.files = chosen.files;
              input.dispatchEvent(new Event("change", { bubbles: true }));
            } else {
              host.dispatchEvent(
                new CustomEvent("harmo:files", {
                  bubbles: true,
                  detail: { files: input.multiple ? dropped : dropped.slice(0, 1) },
                }),
              );
            }
          },
          enabled: () => !input.disabled,
          takes: () => input.matches(":enabled"),
        }),
      );
    }
  }

  return disposer.dispose;
}
