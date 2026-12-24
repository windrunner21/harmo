// Playground demo harness for PasswordInput: sample password strength meter
// rule and copy. Core show/hide toggle & auto-hide on submit/reset/bfcache
// live in @harmo-ui/js.
{
  const onReset = (input, then) =>
    document.addEventListener(
      "reset",
      (event) => {
        if (event.target !== input.form) return;
        setTimeout(() => {
          if (!event.defaultPrevented) then();
        });
      },
      true,
    );

  const levels = [
    { word: "", hint: "" },
    {
      word: "Too weak",
      hint: "Passwords need to be at least 10 characters. Include multiple words and phrases to make it more secure.",
      status: "error",
    },
    { word: "Medium", hint: "Include multiple words and phrases to make it more secure." },
    { word: "Strong", hint: "", status: "success" },
  ];
  const strength = (value) => {
    if (value === "") return 0;
    if (value.length < 10) return 1;
    const kinds = [/[A-Z]/, /[a-z]/, /\d/, /[!@#$%^&*(),.?":{}|<>]/];
    return kinds.every((kind) => kind.test(value)) ? 3 : 2;
  };

  for (const input of document.querySelectorAll("[data-example-password-strength]")) {
    const field = input.closest(".hfield");
    const word = field.querySelector(".hpassword-strength");
    const details = field.querySelector(".hpassword-details");
    const meter = field.querySelector(".hmeter");
    const hint = field.querySelector(".hpassword-hint");
    const error = field.querySelector(":scope > .herror");
    let shown = 0;

    const stepAside = () => {
      const aside = Boolean(error?.textContent);
      word.hidden = aside;
      details.hidden = shown === 0 || aside;
      const ids = (input.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter((id) => id && id !== word.id && id !== hint.id);
      if (!aside) ids.push(word.id, hint.id);
      input.setAttribute("aria-describedby", ids.join(" "));
    };

    const sync = () => {
      const value = strength(input.value);
      if (value === shown) return;
      shown = value;
      const level = levels[value];
      stepAside();
      if (value === 0) {
        word.textContent = "";
        word.removeAttribute("data-status");
        if (!error?.textContent) input.removeAttribute("aria-invalid");
        return;
      }
      word.textContent = level.word;
      hint.textContent = level.hint;
      meter.setAttribute("aria-valuenow", value);
      if (level.word) meter.setAttribute("aria-valuetext", level.word);
      else meter.removeAttribute("aria-valuetext");
      for (const element of [word, meter, hint]) {
        if (level.status) element.dataset.status = level.status;
        else element.removeAttribute("data-status");
      }
      meter.querySelectorAll(".hmeter-segment").forEach((segment, index) => {
        segment.toggleAttribute("data-filled", index < value);
      });
      if (value === 1) input.setAttribute("aria-invalid", "true");
      else if (!error?.textContent) input.removeAttribute("aria-invalid");
    };
    input.addEventListener("input", sync);
    onReset(input, sync);
    if (error) new MutationObserver(stepAside).observe(error, { childList: true, characterData: true, subtree: true });
    sync();
    stepAside();
  }
}
