// Playground demo harness for OtpInput: initializes dynamically inserted OTP
// steps (sign-in/sign-up flows) via Harmo.initOtpInput and previews submitted
// codes on [data-example-otp-form]. Core OTP behavior lives in @harmo-ui/js.
{
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        for (const root of [node, ...node.querySelectorAll(".hotp-input")]) {
          if (root.matches(".hotp-input")) {
            if (root.closest("[data-example-otp-form]")) root.setAttribute("data-submit", "");
            Harmo.initOtpInput(root);
          }
        }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  for (const form of document.querySelectorAll("[data-example-otp-form]")) {
    const status = form.querySelector("[data-example-otp-status]");
    if (!status) continue;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      status.textContent = `Sent ${new FormData(form).get("code")}`;
      status.dataset.status = "success";
    });
    form.addEventListener("reset", () => {
      status.textContent = "Not sent yet";
      status.removeAttribute("data-status");
    });
  }
}
