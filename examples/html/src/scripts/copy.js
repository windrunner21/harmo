// Playground demo harness for CopyField: regenerates the API key input value.
// Core CopyButton/ShareButton behavior lives in @harmo-ui/js.
{
  for (const button of document.querySelectorAll("[data-example-regenerate]")) {
    button.addEventListener("click", () => {
      const field = document.getElementById(button.dataset.exampleRegenerate);
      field.value = `key_${Math.random().toString(36).slice(2, 13)}`;
    });
  }
}
