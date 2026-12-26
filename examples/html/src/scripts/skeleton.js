// Example only: toggles the wrapper and region examples between loading /
// refreshing and settled states, mirroring what an app does as data arrives.
{
  for (const demo of document.querySelectorAll("[data-example-skeleton-wrap]")) {
    const button = demo.querySelector("[data-example-skeleton-toggle]");
    const label = button?.querySelector(".hbutton-label");
    const target = demo.querySelector("[data-example-skeleton-target]");
    const content = target?.querySelector(":scope > .hskeleton-content");
    if (!button || !label || !target || !content) continue;

    button.addEventListener("click", () => {
      const nextLoading = target.getAttribute("aria-busy") !== "true";
      if (nextLoading) {
        target.setAttribute("aria-busy", "true");
        content.setAttribute("inert", "");
        content.setAttribute("aria-hidden", "true");
        if (!target.querySelector(":scope > .hskeleton-overlay")) {
          const overlay = document.createElement("span");
          overlay.className = "hskeleton hskeleton-overlay";
          overlay.setAttribute("aria-hidden", "true");
          target.append(overlay);
        }
        label.textContent = "Reveal content";
      } else {
        target.removeAttribute("aria-busy");
        content.removeAttribute("inert");
        content.removeAttribute("aria-hidden");
        target.querySelector(":scope > .hskeleton-overlay")?.remove();
        label.textContent = "Show skeleton";
      }
    });
  }

  for (const demo of document.querySelectorAll("[data-example-skeleton-region]")) {
    const button = demo.querySelector("[data-example-region-toggle]");
    const label = button?.querySelector(".hbutton-label");
    const target = demo.querySelector("[data-example-region-target]");
    if (!button || !label || !target) continue;

    button.addEventListener("click", () => {
      const nextRefreshing = target.getAttribute("aria-busy") !== "true";
      if (nextRefreshing) {
        target.setAttribute("aria-busy", "true");
        label.textContent = "Finish refreshing";
      } else {
        target.removeAttribute("aria-busy");
        label.textContent = "Start refreshing";
      }
    });
  }
}
