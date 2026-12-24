// Playground demo harness for Dialog & Drawer: unsaved-changes confirmation
// and ?dialog=<id> URL routing. Core smooth exit transitions live in @harmo-ui/js.
{
  // Register unsaved-changes guard in capture phase so it runs before @harmo-ui/js's
  // bubble-phase cancel listener.
  for (const settings of document.querySelectorAll("dialog[data-example-unsaved]")) {
    const asking = document.getElementById(settings.dataset.exampleUnsaved);
    const form = settings.querySelector("form");
    const fields = [...form.querySelectorAll("input")];

    settings.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") form.reset();
      else asking.close();
    });
    form.addEventListener("submit", () => {
      for (const field of fields) field.defaultValue = field.value;
    });

    settings.addEventListener(
      "cancel",
      (event) => {
        if (!event.cancelable || fields.every((field) => field.value === field.defaultValue)) return;
        event.preventDefault();
        asking.showModal();
      },
      true,
    );

    asking.querySelector("[data-example-discard]")?.addEventListener("click", () => Harmo.closeDialog(settings));
    asking.addEventListener("close", () => {
      if (settings.open && !settings.contains(document.activeElement)) fields[0]?.focus();
    });
  }

  // URL-synced dialogs (?dialog=<id>).
  const linked = [...document.querySelectorAll("dialog[data-example-url-dialog]")];
  const named = () => new URL(location.href).searchParams.get("dialog");

  const sync = () => {
    for (const dialog of linked) {
      const wanted = dialog.id === named();
      if (wanted && dialog.hasAttribute("data-closing")) dialog.removeAttribute("data-closing");
      if (wanted && !dialog.open) dialog.showModal();
      if (!wanted && dialog.open) Harmo.closeDialog(dialog);
    }
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link || (link.target && link.target !== "_self")) return;
    const url = new URL(link.href);
    const samePage =
      url.protocol === location.protocol && url.host === location.host && url.pathname === location.pathname;
    if (!samePage) return;
    const id = url.searchParams.get("dialog");
    if (!linked.some((dialog) => dialog.id === id)) return;
    event.preventDefault();
    const next = new URL(location.href);
    next.searchParams.set("dialog", id);
    history.pushState({ dialog: true }, "", next);
    sync();
  });

  for (const dialog of linked) {
    dialog.addEventListener("close", () => {
      if (named() !== dialog.id) return;
      if (history.state?.dialog) history.back();
      else {
        const url = new URL(location.href);
        url.searchParams.delete("dialog");
        history.replaceState(null, "", url);
      }
    });
  }

  addEventListener("popstate", sync);
  sync();
}
