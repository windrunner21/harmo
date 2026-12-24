// Playground-only pre-boot bridge: translates data-example-* attributes in
// examples/html/src/components/*.html onto @harmo-ui/js's public data-* hooks
// before harmo.min.js initializes, so the HTML partials keep their exact
// contract with React's markup.test.tsx while every component behavior runs
// from @harmo-ui/js as the single source of truth.
{
  const copyAttr = (el, from, to) => {
    if (el.hasAttribute(from) && !el.hasAttribute(to)) {
      el.setAttribute(to, el.getAttribute(from) ?? "");
    }
  };

  // Auth pattern pages expect a Toaster region to exist before initHarmo runs.
  if (!document.querySelector(".htoaster") && document.querySelector(".hauth-form")) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<section class="htoaster" popover="manual" tabindex="-1" aria-label="Notifications (F8)">
        <ol class="htoaster-list"></ol>
        <div class="htoaster-announce" role="status" aria-atomic="false"></div>
        <div class="htoaster-announce" role="alert" aria-atomic="false"></div>
      </section>`,
    );
  }

  for (const el of document.querySelectorAll(".htabs")) {
    if (el.hasAttribute("data-example-no-script")) el.setAttribute("data-no-script", "");
    else el.setAttribute("data-client", "");
  }
  for (const bar of document.querySelectorAll(".hfilter-bar")) {
    bar.setAttribute("data-client", "");
  }
  for (const el of document.querySelectorAll(".htable-of-contents")) {
    const syncOffset = () => {
      if (el.hasAttribute("data-example-offset")) el.setAttribute("data-offset", el.getAttribute("data-example-offset") ?? "");
      else el.removeAttribute("data-offset");
    };
    syncOffset();
    new MutationObserver(syncOffset).observe(el, { attributes: true, attributeFilter: ["data-example-offset"] });
  }
  for (const el of document.querySelectorAll(".htag-remove[data-example-remove]")) {
    el.setAttribute("data-remove", "");
  }
  for (const list of document.querySelectorAll(".htag-list")) {
    for (const attr of [...list.attributes]) {
      if (attr.name.startsWith("data-example-more-text")) {
        list.setAttribute(attr.name.replace("data-example-", "data-"), attr.value);
      } else if (attr.name.startsWith("data-example-more-label")) {
        list.setAttribute(attr.name.replace("data-example-", "data-"), attr.value);
      }
    }
  }
  for (const el of document.querySelectorAll("textarea[data-example-counter]")) {
    copyAttr(el, "data-example-counter", "data-counter");
  }
  for (const el of document.querySelectorAll(".hcheckbox[data-example-indeterminate]")) {
    el.setAttribute("data-indeterminate", "");
  }
  for (const toggle of document.querySelectorAll(".hpassword-toggle")) {
    if (!toggle.hasAttribute("data-show-label")) toggle.setAttribute("data-show-label", "Show password");
    if (!toggle.hasAttribute("data-hide-label")) toggle.setAttribute("data-hide-label", "Hide password");
  }
  for (const btn of document.querySelectorAll(".hsidebar-toggle-button")) {
    copyAttr(btn, "data-example-collapse-label", "data-collapse-label");
    copyAttr(btn, "data-example-expand-label", "data-expand-label");
  }
  for (const btn of document.querySelectorAll(".hcopy")) {
    copyAttr(btn, "data-example-copy", "data-copy");
    copyAttr(btn, "data-example-copied", "data-copied-label");
    copyAttr(btn, "data-example-share", "data-share");
    copyAttr(btn, "data-example-share-title", "data-share-title");
  }
  for (const el of document.querySelectorAll(".hselect-value[data-example-placeholder]")) {
    copyAttr(el, "data-example-placeholder", "data-placeholder-text");
  }
  for (const el of document.querySelectorAll(".hoption[data-example-keywords]")) {
    copyAttr(el, "data-example-keywords", "data-keywords");
  }
  for (const el of document.querySelectorAll(".hlistbox-search-input")) {
    const syncEmpty = () => {
      if (el.hasAttribute("data-example-empty")) el.setAttribute("data-empty-label", el.getAttribute("data-example-empty") ?? "");
      else el.removeAttribute("data-empty-label");
    };
    syncEmpty();
    new MutationObserver(syncEmpty).observe(el, { attributes: true, attributeFilter: ["data-example-empty"] });
  }
  for (const el of document.querySelectorAll('.hcombobox > input[role="combobox"]')) {
    copyAttr(el, "data-example-empty", "data-empty-label");
    copyAttr(el, "data-example-remove-label", "data-remove-label");
  }
  for (const el of document.querySelectorAll("[data-example-pattern]")) {
    copyAttr(el, "data-example-pattern", "data-pattern");
    copyAttr(el, "data-example-flags", "data-flags");
  }
  for (const popup of document.querySelectorAll(".hmentions > .hpopup")) {
    copyAttr(popup, "data-example-trigger", "data-trigger");
    if (popup.hasAttribute("data-example-at-start")) popup.setAttribute("data-at-start", "");
    const syncValues = () => {
      for (const opt of popup.querySelectorAll(".hoption[data-example-value]")) {
        const val = opt.getAttribute("data-example-value") ?? "";
        if (opt.getAttribute("data-value") !== val) opt.setAttribute("data-value", val);
      }
    };
    syncValues();
    const listbox = popup.querySelector(".hlistbox");
    if (listbox) {
      new MutationObserver(syncValues).observe(listbox, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-example-value"],
      });
    }
  }
  for (const cal of document.querySelectorAll(".hcalendar")) {
    copyAttr(cal, "data-example-locale", "data-locale");
    copyAttr(cal, "data-example-today", "data-today");
    copyAttr(cal, "data-example-min", "data-min");
    copyAttr(cal, "data-example-max", "data-max");
  }
  for (const picker of document.querySelectorAll(".hdate-picker")) {
    if (picker.hasAttribute("data-example-words") || picker.hasAttribute("data-example-time")) {
      picker.setAttribute("data-no-script", "");
    } else {
      copyAttr(picker, "data-example-date-error", "data-error-message");
    }
  }
  for (const btn of document.querySelectorAll(".htime-picker[popovertarget]")) {
    copyAttr(btn, "data-example-locale", "data-locale");
    copyAttr(btn, "data-example-name", "data-name");
    const popup = document.getElementById(btn.getAttribute("popovertarget"));
    if (!popup) continue;
    for (const col of popup.querySelectorAll(".htime-picker-column[data-example-column]")) {
      copyAttr(col, "data-example-column", "data-column");
    }
    for (const opt of popup.querySelectorAll('[role="option"][data-example-value]')) {
      copyAttr(opt, "data-example-value", "data-value");
    }
  }
  for (const chip of document.querySelectorAll('.hfilter-chip[aria-haspopup="dialog"]')) {
    const popup = document.getElementById(chip.getAttribute("popovertarget"));
    if (!popup?.classList.contains("hdate-filter")) continue;
    copyAttr(chip, "data-example-gte", "data-gte");
    copyAttr(chip, "data-example-lte", "data-lte");
    copyAttr(chip, "data-example-start-label", "data-start-label");
    for (const opt of popup.querySelectorAll(".hoption[data-example-value]")) {
      copyAttr(opt, "data-example-value", "data-value");
    }
    const msg = popup.querySelector(".hdate-filter-message");
    if (msg) {
      copyAttr(msg, "data-example-invalid", "data-invalid-message");
      copyAttr(msg, "data-example-order", "data-order-message");
    }
  }
  for (const chip of document.querySelectorAll('.hfilter-chip[popovertarget]:not([aria-haspopup="dialog"])')) {
    const popup = document.getElementById(chip.getAttribute("popovertarget"));
    if (!popup) continue;
    if (!chip.hasAttribute("data-count-label")) chip.setAttribute("data-count-label", "{count} selected");
    const listbox = popup.querySelector(".hlistbox");
    if (listbox?.getAttribute("aria-multiselectable") === "true" && !popup.querySelector(".hlistbox-footer")) {
      chip.setAttribute("data-clear-label", "Clear filters");
    }
    for (const btn of popup.querySelectorAll("[data-example-apply]")) {
      btn.setAttribute("data-apply", "");
    }
  }
  for (const count of document.querySelectorAll(".hfilters .hfilters-count[data-example-locale]")) {
    copyAttr(count, "data-example-locale", "data-locale");
  }
  for (const btn of document.querySelectorAll(".hdrop-zone [data-example-pick]")) {
    btn.setAttribute("data-pick", "");
  }
  for (const host of document.querySelectorAll("[data-example-files]")) {
    host.setAttribute("data-files", "");
    if (host.matches(".hfile-list")) host.setAttribute("data-no-script", "");
    for (const list of host.querySelectorAll(".hfile-list")) {
      list.setAttribute("data-no-script", "");
    }
  }
  for (const fi of document.querySelectorAll(".hfile-input[data-example-choose]")) {
    copyAttr(fi, "data-example-choose", "data-choose-label");
    copyAttr(fi, "data-example-ending", "data-accept-ending");
    if (fi.hasAttribute("data-example-image")) fi.setAttribute("data-accept-image", "");
    copyAttr(fi, "data-example-max-bytes", "data-max-bytes");
    copyAttr(fi, "data-example-max-files", "data-max-files");
    copyAttr(fi, "data-example-wrong-type", "data-wrong-type-label");
    copyAttr(fi, "data-example-too-large", "data-too-large-label");
    copyAttr(fi, "data-example-too-many", "data-too-many-label");
  }
  for (const menu of document.querySelectorAll(".hcommand-menu")) {
    if (menu.querySelector("[data-example-found]")) {
      menu.setAttribute("data-no-script", "");
      continue;
    }
    const listbox = menu.querySelector(".hlistbox");
    const input = listbox?.id ? document.querySelector(`input[role="combobox"][aria-controls="${CSS.escape(listbox.id)}"]`) : null;
    const dialog = menu.matches("dialog") ? menu : null;
    const trigger = dialog?.id ? document.querySelector(`[commandfor="${CSS.escape(dialog.id)}"]`) : null;
    if (input) copyAttr(input, "data-example-empty", "data-empty-label");
    const owner = trigger ?? input;
    if (owner) {
      copyAttr(owner, "data-example-shortcut", "data-shortcut");
      copyAttr(owner, "data-example-shortcut-switch", "data-shortcut-switch");
      const kbd = owner === input ? input?.parentElement?.querySelector(":scope > .hkbd") : trigger?.querySelector(".hkbd");
      if (kbd) copyAttr(kbd, "data-example-apple", "data-apple-shortcut");
    }
    for (const opt of menu.querySelectorAll(".hoption[data-example-value]")) {
      copyAttr(opt, "data-example-value", "data-value");
    }
  }
  for (const composer of document.querySelectorAll(".hcomposer")) {
    composer.setAttribute("data-no-script", "");
  }
  for (const close of document.querySelectorAll(".hlauncher [data-example-close]")) {
    close.setAttribute("data-launcher-close", "");
  }
  for (const otp of document.querySelectorAll("[data-example-otp-form] .hotp-input")) {
    otp.setAttribute("data-submit", "");
  }
}
