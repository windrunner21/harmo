// Playground demo harness for Launcher: unread badge simulation and incoming
// demo messages. Core toggle, Escape, and focus management live in @harmo-ui/js.
{
  const later = [
    "It's on its way: the courier picks it up at 2 PM.",
    "You'll get a text with the tracking link once it's out.",
    "Anything else I can help with?",
  ];

  for (const launcher of document.querySelectorAll(".hlauncher[data-example-unread]")) {
    const panel = launcher.querySelector(":scope > .hlauncher-panel");
    const button = launcher.querySelector(":scope > .hlauncher-button");
    const status = launcher.querySelector(":scope > .hlauncher-status");
    const label = button.getAttribute("aria-label");
    let unread = 0;

    const count = (name) => {
      button.querySelector(":scope > .hbadge")?.remove();
      button.setAttribute("aria-label", unread > 0 ? `${label}, ${unread} new` : label);
      status.textContent = unread === 0 ? "" : unread === 1 ? `New message from ${name}` : `${unread} new messages`;
      if (unread === 0) return;
      const badge = document.createElement("span");
      badge.className = "hbadge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = unread > 99 ? "99+" : String(unread);
      if (unread === 1) {
        badge.toggleAttribute("data-new", true);
        badge.addEventListener("animationend", () => badge.removeAttribute("data-new"), { once: true });
      }
      button.append(badge);
    };

    launcher.addEventListener("harmo:toggle", (event) => {
      if (event.detail.open) {
        unread = 0;
        count();
      }
    });

    launcher.addEventListener("example-unread", (event) => {
      if (panel.hasAttribute("data-open")) return;
      unread += 1;
      count(event.detail.name);
    });

    const arrive = launcher.parentElement.querySelector("[data-example-arrive]");
    let sent = 0;
    arrive?.addEventListener("click", () => {
      const text = later[sent++];
      if (!text) return;
      arrive.disabled = sent >= later.length;
      const conversation = panel.querySelector(".hconversation");
      conversation.dispatchEvent(
        new CustomEvent("example-message-add", { detail: { from: "assistant", text, bubble: true } }),
      );
      launcher.dispatchEvent(new CustomEvent("example-unread", { detail: { name: arrive.dataset.exampleName } }));
    });
  }
}
