// Playground demo harness for TimePicker: form submit preview.
// Core column listbox, keyboard navigation, and hidden-input sync live in @harmo-ui/js.
{
  for (const button of document.querySelectorAll(".htime-picker[popovertarget]")) {
    const form = button.form;
    if (!form || !("exampleSend" in form.dataset)) continue;
    const popup = document.getElementById(button.getAttribute("popovertarget"));
    const hidden = popup?.parentElement?.querySelector(`input[type="hidden"][name="${button.dataset.name}"]`);
    const status = form.querySelector('[role="status"]');
    if (!hidden || !status) continue;
    let held = hidden.value;
    button.addEventListener("harmo:time", (event) => {
      if (event.detail.value !== held) {
        status.hidden = true;
        status.textContent = "";
      }
      held = event.detail.value;
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      status.textContent = `Sent ${new FormData(form).get(hidden.name)}`;
      status.hidden = false;
    });
  }
}
