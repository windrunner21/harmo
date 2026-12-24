// Playground demo harness for Toast: triggers Harmo.toast() from demo buttons,
// example:toast events, and the Drawer "taken shortcut" form. Core toaster
// behavior lives in @harmo-ui/js.
{
  const toaster = document.querySelector(".htoaster");
  if (toaster) {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-example-toast-title], [data-example-toast-stack]");
      if (!button) return;
      const position = button.dataset.exampleToastPosition;
      if (position) {
        if (position === "bottom-center") toaster.removeAttribute("data-position");
        else toaster.dataset.position = position;
      }
      if (button.hasAttribute("data-example-toast-stack")) {
        Harmo.toast({ status: "success", title: "Contact added", description: "Sam Rivera, +44 7700 900123" });
        setTimeout(
          () =>
            Harmo.toast({
              status: "warning",
              title: "2 contacts were already in the list",
              description: "We kept the existing ones and skipped the copies.",
            }),
          250,
        );
        setTimeout(() => Harmo.toast({ status: "info", title: "Chat assigned to you" }), 500);
        return;
      }
      const {
        exampleToastId,
        exampleToastStatus,
        exampleToastTitle,
        exampleToastDescription,
        exampleToastDuration,
        exampleToastAction,
      } = button.dataset;
      Harmo.toast({
        id: exampleToastId,
        status: exampleToastStatus,
        title: exampleToastTitle,
        description: exampleToastDescription,
        duration:
          exampleToastDuration === "Infinity"
            ? Infinity
            : exampleToastDuration
              ? Number(exampleToastDuration)
              : undefined,
        action: exampleToastAction ? { label: exampleToastAction } : undefined,
      });
    });

    document.addEventListener("example:toast", (event) => {
      if (event.detail?.title) Harmo.toast(event.detail);
    });

    for (const form of document.querySelectorAll("form[data-example-taken]")) {
      form.addEventListener("submit", (event) => {
        const shortcut = form.elements.namedItem("shortcut");
        const value = shortcut.value.trim();
        if (value === form.dataset.exampleTaken) {
          event.preventDefault();
          Harmo.toast({
            status: "error",
            title: "Couldn't save the quick reply",
            description: `The shortcut ${value} is already taken. Pick another one.`,
          });
          return;
        }
        Harmo.toast({
          status: "success",
          title: "Quick reply saved",
          description: `Type ${value} in a chat to use it.`,
        });
      });
    }
  }
}
