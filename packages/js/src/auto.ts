import * as Harmo from "./index.ts";

export * from "./index.ts";

declare global {
  interface Window {
    Harmo?: typeof Harmo;
  }
}

if (typeof globalThis !== "undefined") {
  (globalThis as { Harmo?: typeof Harmo }).Harmo = Harmo;
}

const boot = (): void => {
  Harmo.initHarmo(document);
};

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
}
