// Playground demo harness for Search: Ctrl/⌘+K focus shortcut and demo list
// filtering. Core search clear/Escape/reset logic lives in @harmo-ui/js.
{
  const apple = /mac|iphone|ipad|ipod/i.test(
    navigator.userAgentData?.platform || navigator.platform || navigator.userAgent,
  );
  for (const input of document.querySelectorAll("[data-example-search-shortcut]")) {
    const kbd = input.parentElement.querySelector(":scope > .hkbd");
    if (apple) {
      kbd.textContent = kbd.dataset.exampleApple;
      input.setAttribute("aria-keyshortcuts", "Meta+K");
    }
    document.addEventListener("keydown", (event) => {
      if ((event.key !== "k" && event.key !== "K") || event.altKey || event.shiftKey) return;
      if (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      input.focus();
    });
  }

  for (const input of document.querySelectorAll("[data-example-filter]")) {
    const list = document.getElementById(input.dataset.exampleFilter);
    input.addEventListener("input", () => {
      const query = input.value.trim().toLowerCase();
      for (const row of list.children) row.hidden = !row.textContent.toLowerCase().includes(query);
    });
  }
}
