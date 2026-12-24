// Playground demo harness for Checkbox: enables/disables another control.
// Indeterminate syncing lives in @harmo-ui/js.
{
  for (const checkbox of document.querySelectorAll("[data-example-enables]")) {
    const control = document.getElementById(checkbox.dataset.exampleEnables);
    checkbox.addEventListener("change", () => {
      control.disabled = !checkbox.checked;
    });
  }
}
