// Playground demo harness for Sidebar: updates aria-current="page" on link
// clicks instead of navigating. Core collapse & flyout logic lives in @harmo-ui/js.
{
  for (const sidebar of document.querySelectorAll(".hsidebar[data-example-router]")) {
    sidebar.addEventListener("click", (event) => {
      const link = event.target.closest("a.hsidebar-item, a.hsidebar-sub-item");
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      for (const current of sidebar.querySelectorAll('[aria-current="page"]')) {
        current.removeAttribute("aria-current");
      }
      link.setAttribute("aria-current", "page");
    });
  }
}
