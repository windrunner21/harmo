// Playground-only post-boot compatibility bridge: connects @harmo-ui/js
// (loaded via harmo.min.js) with the playground's demo-only scripts (chat,
// kanban, contact-form, file-list, auth patterns).
var changeButtonWidth = Harmo.changeButtonWidth;
var watchFileDrop = Harmo.watchFileDrop;
var setUpCopyButton = (button) => {
  const copyAttr = (from, to) => {
    if (button.hasAttribute(from) && !button.hasAttribute(to)) {
      button.setAttribute(to, button.getAttribute(from) ?? "");
    }
  };
  copyAttr("data-example-copy", "data-copy");
  copyAttr("data-example-copied", "data-copied-label");
  copyAttr("data-example-share", "data-share");
  copyAttr("data-example-share-title", "data-share-title");
  Harmo.initCopy(button);
};

{
  // Bridge Harmo custom events <-> playground demo events.
  document.addEventListener("harmo:files", (event) => {
    event.target.dispatchEvent(
      new CustomEvent("example-files-add", { bubbles: true, detail: event.detail.files }),
    );
  });

  document.addEventListener("harmo:select", (event) => {
    event.target.dispatchEvent(new CustomEvent("example-select-change", { bubbles: true }));
  });

  for (const trigger of document.querySelectorAll(".hselect[popovertarget]:not(.hphone-input-country)")) {
    trigger.addEventListener("example-select", (event) => {
      const option = event.detail;
      const key = option ? (option.dataset.value ?? option.id) : null;
      Harmo.setSelectValue(trigger, key);
    });
  }

  for (const backdrop of document.querySelectorAll(".hinput-highlight-backdrop, .htextarea-highlight-backdrop")) {
    const field = backdrop.previousElementSibling;
    field?.addEventListener("example-redraw", () => Harmo.redrawHighlight(field));
  }

  document.addEventListener("harmo:jump", (event) => {
    event.target.dispatchEvent(new CustomEvent("example-jump", { bubbles: false }));
  });

  for (const cal of document.querySelectorAll(".hcalendar")) {
    cal.addEventListener("example-calendar-show", (event) => Harmo.setCalendarDate(cal, event.detail));
    const setBtn = cal.parentElement?.querySelector("[data-example-calendar-set]");
    setBtn?.addEventListener("click", () => Harmo.setCalendarDate(cal, setBtn.dataset.exampleCalendarSet));
  }

  for (const picker of document.querySelectorAll(".hdate-picker:not([data-no-script])")) {
    const shownValue = picker.closest(".hfield")?.parentElement?.querySelector("[data-example-date-value]");
    picker.addEventListener("harmo:date", (event) => {
      if (shownValue) shownValue.textContent = event.detail.value ?? "none";
      picker.dispatchEvent(new CustomEvent("example-date-picker-change", { detail: event.detail.value }));
    });
    picker.addEventListener("example-date-picker-set", (event) => {
      Harmo.setDatePickerValue(picker, event.detail);
    });
  }

  // Listbox footer Clear demo button.
  for (const button of document.querySelectorAll("[data-example-clear]")) {
    button.addEventListener("click", () => {
      for (const option of button.closest(".hpopup").querySelectorAll('.hoption[aria-selected="true"]')) {
        option.setAttribute("aria-selected", "false");
      }
    });
  }

  // Dropdown Menu "chosen item" demo readout.
  for (const menu of document.querySelectorAll(".hdropdown-menu")) {
    menu.addEventListener("click", (event) => {
      const item = event.target.closest(".hdropdown-menu-item");
      if (!item || item.matches("a") || item.hasAttribute("popovertarget")) return;
      let root = menu;
      while (root.parentElement?.closest(".hdropdown-menu")) root = root.parentElement.closest(".hdropdown-menu");
      const note = root.nextElementSibling;
      if (note?.matches("[data-example-chosen]") && item.matches("button")) {
        note.textContent = note.dataset.exampleChosen.replace("{label}", item.textContent.trim());
        note.hidden = false;
      }
    });
  }

  // Command Menu "picked command" demo readout (for menus managed by @harmo-ui/js).
  document.addEventListener("harmo:command", (event) => {
    const menu = event.target;
    const picked = menu.nextElementSibling?.matches("[data-example-picked]") ? menu.nextElementSibling : null;
    if (picked) {
      picked.textContent = picked.dataset.examplePicked.replace("{value}", event.detail.value ?? "");
      picked.hidden = false;
    }
  });
}
