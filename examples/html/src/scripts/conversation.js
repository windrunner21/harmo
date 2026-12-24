// Playground demo harness for Conversation: appends simulated messages sent
// via example-message-add. Core scroll-following and Jump-to-latest live in @harmo-ui/js.
{
  const messageOf = (from, text, files = [], bubble = false) => {
    const item = document.createElement("li");
    item.className = "hmessage";
    item.dataset.from = from;
    item.toggleAttribute("data-bubble", bubble);
    const body = document.createElement("div");
    body.className = "hmessage-body";
    if (files.length > 0) {
      const list = document.createElement("ul");
      list.className = "hfile-list";
      list.setAttribute("role", "list");
      list.setAttribute("aria-label", "Attachments");
      list.tabIndex = -1;
      for (const row of files) row.querySelector(".hfile-list-actions")?.replaceChildren();
      list.append(...files);
      body.append(list);
    }
    if (text) {
      const content = document.createElement("div");
      content.className = "hmessage-text";
      content.textContent = text;
      body.append(content);
    }
    item.append(body);
    if (from !== "user") {
      item.toggleAttribute("data-new", true);
      item.addEventListener("animationend", (event) => {
        if (event.target === item) item.removeAttribute("data-new");
      });
    }
    return item;
  };

  for (const conversation of document.querySelectorAll(".hconversation")) {
    const list = conversation.querySelector(".hconversation-list");
    conversation.addEventListener("example-message-add", (event) => {
      const { from, text, files, bubble } = event.detail;
      conversation.querySelector(".hconversation-empty")?.remove();
      list.hidden = false;
      list.append(messageOf(from, text, files, bubble));
    });
  }
}
