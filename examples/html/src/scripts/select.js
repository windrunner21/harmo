// Playground demo harness for Select: shows form payload on submit instead of
// navigating. Core select & fallback syncing live in @harmo-ui/js.
{
  for (const form of document.querySelectorAll("form[data-example-form]")) {
    const output = form.querySelector("[data-example-submitted]");
    const waiting = output.value;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const sent = new URLSearchParams(new FormData(form)).toString();
      output.value = sent ? `Sends ${sent}` : "Sends nothing";
    });
    document.addEventListener("example-select-change", (event) => {
      if (event.target.form === form) output.value = waiting;
    });
  }
}
