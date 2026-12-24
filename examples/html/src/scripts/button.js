// Playground demo harness for Button: simulated loading state, hold-to-confirm
// working preview, and toggle buttons. Core aria-disabled, hold-to-confirm,
// and width-morphing behaviors live in @harmo-ui/js.
{
  for (const button of document.querySelectorAll("[data-example-loading]")) {
    button.addEventListener("click", (event) => {
      if (event.defaultPrevented || button.getAttribute("aria-busy") === "true") return;
      Harmo.setButtonLoading(button, true);
      setTimeout(() => Harmo.setButtonLoading(button, false), 2000);
    });
  }

  for (const button of document.querySelectorAll(".hbutton[data-hold]")) {
    button.addEventListener("harmo:hold", () => {
      const labels = [...button.querySelectorAll(".hbutton-label")];
      const label = labels[0]?.textContent ?? "";
      const spinners = [];
      Harmo.changeButtonWidth(button, () => {
        for (const span of labels) {
          span.textContent = button.dataset.exampleWorking ?? label;
          const spinner = document.createElement("span");
          spinner.className = "hspinner";
          spinner.setAttribute("aria-hidden", "true");
          span.after(spinner);
          spinners.push(spinner);
        }
        button.setAttribute("aria-busy", "true");
        button.setAttribute("aria-disabled", "true");
      });
      setTimeout(() => {
        Harmo.changeButtonWidth(button, () => {
          for (const spinner of spinners) spinner.remove();
          for (const span of labels) span.textContent = label;
          button.removeAttribute("aria-busy");
          button.removeAttribute("aria-disabled");
        });
      }, 1500);
    });
  }

  for (const toggle of document.querySelectorAll("[data-example-toggle]")) {
    toggle.addEventListener("click", () => {
      toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true"));
    });
  }
}
