// Playground demo harness for Combobox: "Picked by the app" button and
// simulated async "Searching as you type" results. Core single, free-text,
// and multiple combobox logic lives in @harmo-ui/js.
{
  const template = document.createElement("template");
  template.innerHTML = `<svg class="hoption-check" viewBox="5.845 5.87 14 14" aria-hidden="true" focusable="false"><path d="M11.4261 16.455C11.2261 16.455 11.0361 16.375 10.8961 16.235L8.06613 13.405C7.77613 13.115 7.77613 12.635 8.06613 12.345C8.35613 12.055 8.83613 12.055 9.12613 12.345L11.4261 14.645L16.5661 9.505C16.8561 9.215 17.3361 9.215 17.6261 9.505C17.9161 9.795 17.9161 10.275 17.6261 10.565L11.9561 16.235C11.8161 16.375 11.6261 16.455 11.4261 16.455Z" fill="currentColor" /></svg>`;

  for (const button of document.querySelectorAll("[data-example-pick]")) {
    const input = document.getElementById(button.dataset.examplePick);
    if (!input) continue;
    button.addEventListener("click", () => {
      Harmo.setComboboxValue(input, button.dataset.examplePickValue ?? null);
    });
  }

  for (const input of document.querySelectorAll(".hcombobox > input[data-example-late-results]")) {
    const listbox = document.getElementById(input.getAttribute("aria-controls"));
    const hidden = listbox.closest(".hpopup").nextElementSibling;
    const people = input.dataset.exampleLateResults.split(";").map((entry) => entry.split(":"));
    const optionFor = ([value, name]) => {
      const option = document.createElement("li");
      Object.assign(option, { className: "hoption", id: `${input.id}-${value}`, role: "option" });
      option.dataset.value = value;
      option.setAttribute("aria-selected", String(value === hidden.value));
      const label = document.createElement("span");
      label.className = "hoption-label";
      label.textContent = name;
      option.append(label);
      if (value === hidden.value) option.append(template.content.firstElementChild.cloneNode(true));
      return option;
    };
    let timer;
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const wanted = input.value.trim().toLowerCase();
        const found = wanted ? people.filter(([, name]) => name.toLowerCase().includes(wanted)) : [];
        listbox.replaceChildren(...found.map(optionFor));
      }, 300);
    });
  }
}
