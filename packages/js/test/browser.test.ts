import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const pkgRoot = join(import.meta.dir, "..");
const repoRoot = join(pkgRoot, "../..");
const cssPath = join(repoRoot, "packages/css/dist/index.css");
const minBundlePath = join(pkgRoot, "dist/harmo.min.js");
const playwrightEntry = join(repoRoot, "node_modules/.bun/node_modules/playwright-core/index.mjs");
const chromiumPath = ["/usr/bin/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium-browser"].find((p) =>
  existsSync(p),
);

const canRunBrowser = Boolean(chromiumPath && existsSync(playwrightEntry));

let browser: any;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let esmBundleCode = "";
let cssCode = "";
let minBundleCode = "";

async function newFixturePage(bodyHtml: string, { autoBundle = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  const errors: string[] = [];
  page.on("pageerror", (err: Error) => errors.push(err.message));

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" href="/harmo.css" />
  <style>body { padding: 24px; }</style>
</head>
<body>
  ${bodyHtml}
  ${
    autoBundle
      ? `<script src="/harmo.min.js"></script>`
      : `<script type="module">
          import * as Harmo from "/harmo.esm.js";
          window.Harmo = Harmo;
          window.destroyHarmo = Harmo.initHarmo(document);
        </script>`
  }
</body>
</html>`;

  await page.route("**/fixture", (route: any) =>
    route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html }),
  );
  await page.goto(`${baseUrl}/fixture`, { waitUntil: "load" });
  await page.waitForFunction(() => Boolean((window as any).Harmo));
  return { page, errors };
}

const browserTest = (name: string, fn: () => Promise<void>) => test(name, fn, 20_000);

describe.skipIf(!canRunBrowser)("@harmo-ui/js real browser behaviors (Chromium)", () => {
  beforeAll(async () => {
    cssCode = readFileSync(cssPath, "utf8");
    minBundleCode = readFileSync(minBundlePath, "utf8");
    const built = await Bun.build({
      entrypoints: [join(pkgRoot, "src/index.ts")],
      target: "browser",
      format: "esm",
    });
    if (!built.success) throw new Error("Failed to bundle ESM for browser test");
    esmBundleCode = await built.outputs[0]!.text();

    server = Bun.serve({
      port: 0,
      fetch(req) {
        const url = new URL(req.url);
        if (url.pathname === "/harmo.css") {
          return new Response(cssCode, { headers: { "content-type": "text/css; charset=utf-8" } });
        }
        if (url.pathname === "/harmo.esm.js") {
          return new Response(esmBundleCode, { headers: { "content-type": "application/javascript; charset=utf-8" } });
        }
        if (url.pathname === "/harmo.min.js") {
          return new Response(minBundleCode, { headers: { "content-type": "application/javascript; charset=utf-8" } });
        }
        return new Response("ok");
      },
    });
    baseUrl = server.url.origin;

    const pw = await import(playwrightEntry);
    browser = await pw.chromium.launch({
      executablePath: chromiumPath,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  }, 30000);

  afterAll(async () => {
    await browser?.close();
    server?.stop(true);
  });

  browserTest("IIFE auto-init bundle boots cleanly with zero errors and initHarmo is idempotent + tear-downable", async () => {
    const { page, errors } = await newFixturePage(
      `<button id="mbtn" class="hmenu-button" type="button" aria-expanded="false">Menu</button>`,
      { autoBundle: true },
    );
    await page.click("#mbtn");
    expect(await page.getAttribute("#mbtn", "aria-expanded")).toBe("true");
    expect(errors).toEqual([]);
    await page.close();

    const f2 = await newFixturePage(
      `<button id="tbtn" class="hbutton" type="button" data-toggle aria-pressed="false">Toggle</button>`,
    );
    // Calling initHarmo again must not double-bind listeners
    await f2.page.evaluate(() => {
      (window as any).__toggles = 0;
      document.getElementById("tbtn")!.addEventListener("harmo:toggle", () => {
        (window as any).__toggles += 1;
      });
      (window as any).Harmo.initHarmo(document);
    });
    await f2.page.click("#tbtn");
    expect(await f2.page.getAttribute("#tbtn", "aria-pressed")).toBe("true");
    expect(await f2.page.evaluate(() => (window as any).__toggles)).toBe(1);

    // Teardown stops handling clicks
    await f2.page.evaluate(() => (window as any).destroyHarmo());
    await f2.page.click("#tbtn");
    expect(await f2.page.getAttribute("#tbtn", "aria-pressed")).toBe("true");
    expect(await f2.page.evaluate(() => (window as any).__toggles)).toBe(1);
    expect(f2.errors).toEqual([]);
    await f2.page.close();
  });

  browserTest("Tabs: click, ArrowRight/Left/Home/End keyboard navigation, panels, and harmo:tab", async () => {
    const { page, errors } = await newFixturePage(`
      <div class="htabs" id="tabs">
        <div class="htabs-list" role="tablist">
          <span class="htabs-highlight" aria-hidden="true"></span>
          <span class="htabs-indicator" aria-hidden="true"></span>
          <button class="htab" role="tab" id="t1" aria-selected="true" aria-controls="p1" tabindex="0">One</button>
          <button class="htab" role="tab" id="t2" aria-selected="false" aria-controls="p2" tabindex="-1">Two</button>
          <button class="htab" role="tab" id="t3" aria-selected="false" aria-controls="p3" tabindex="-1">Three</button>
        </div>
        <div class="htabs-panel" role="tabpanel" id="p1" aria-labelledby="t1">Panel 1</div>
        <div class="htabs-panel" role="tabpanel" id="p2" aria-labelledby="t2" hidden>Panel 2</div>
        <div class="htabs-panel" role="tabpanel" id="p3" aria-labelledby="t3" hidden>Panel 3</div>
      </div>
    `);

    await page.evaluate(() => {
      (window as any).__tabs = [];
      document.getElementById("tabs")!.addEventListener("harmo:tab", (e: any) => {
        (window as any).__tabs.push(e.detail.tab.id);
      });
    });

    await page.click("#t2");
    expect(await page.getAttribute("#t2", "aria-selected")).toBe("true");
    expect(await page.isVisible("#p2")).toBe(true);
    expect(await page.isVisible("#p1")).toBe(false);

    await page.keyboard.press("End");
    expect(await page.getAttribute("#t3", "aria-selected")).toBe("true");
    expect(await page.isVisible("#p3")).toBe(true);

    await page.keyboard.press("Home");
    expect(await page.getAttribute("#t1", "aria-selected")).toBe("true");
    expect(await page.evaluate(() => (window as any).__tabs)).toEqual(["t2", "t3", "t1"]);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Button: aria-disabled guard, setButtonLoading, and hold-to-confirm harmo:hold", async () => {
    const { page, errors } = await newFixturePage(`
      <button id="dis" class="hbutton" type="button" aria-disabled="true"><span class="hbutton-label">Blocked</span></button>
      <button id="load" class="hbutton" type="button"><span class="hbutton-label">Save</span></button>
      <button id="hold" class="hbutton" type="button" data-hold style="--hbutton-hold-duration: 80ms"><span class="hbutton-label">Hold</span></button>
    `);

    const blockedPrevented = await page.evaluate(() => {
      let prevented = false;
      const btn = document.getElementById("dis")!;
      btn.addEventListener("click", (e) => {
        prevented = e.defaultPrevented;
      });
      btn.click();
      return prevented;
    });
    expect(blockedPrevented).toBe(true);

    await page.evaluate(() => {
      (window as any).Harmo.setButtonLoading(document.getElementById("load")!, true);
    });
    expect(await page.getAttribute("#load", "aria-busy")).toBe("true");
    expect(await page.locator("#load .hspinner").count()).toBe(1);
    await page.evaluate(() => {
      (window as any).Harmo.setButtonLoading(document.getElementById("load")!, false);
    });
    expect(await page.getAttribute("#load", "aria-busy")).toBeNull();
    expect(await page.locator("#load .hspinner").count()).toBe(0);

    await page.evaluate(() => {
      (window as any).__held = 0;
      document.getElementById("hold")!.addEventListener("harmo:hold", () => {
        (window as any).__held += 1;
      });
    });
    const box = (await page.locator("#hold").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(350);
    await page.mouse.up();
    expect(await page.evaluate(() => (window as any).__held)).toBe(1);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Popup + Listbox + Select: open, keyboard select, native select sync, harmo:select, and form reset", async () => {
    const { page, errors } = await newFixturePage(`
      <form id="f">
        <span class="hselect-fallback">
          <select name="greek">
            <option value="a" selected>Alpha</option>
            <option value="b">Beta</option>
            <option value="c">Gamma</option>
          </select>
        </span>
        <button id="sel-trigger" class="hselect" type="button" role="combobox" aria-expanded="false" aria-controls="sel-list" popovertarget="sel-pop">
          <span class="hselect-value">Alpha</span>
        </button>
        <div class="hpopup" id="sel-pop" popover>
          <ul class="hlistbox" id="sel-list" role="listbox" tabindex="-1">
            <li class="hoption" id="opt-a" role="option" data-value="a" aria-selected="true"><span class="hoption-label">Alpha</span></li>
            <li class="hoption" id="opt-b" role="option" data-value="b" aria-selected="false"><span class="hoption-label">Beta</span></li>
            <li class="hoption" id="opt-c" role="option" data-value="c" aria-selected="false"><span class="hoption-label">Gamma</span></li>
          </ul>
        </div>
      </form>
    `);

    await page.evaluate(() => {
      (window as any).__selected = null;
      document.getElementById("sel-trigger")!.addEventListener("harmo:select", (e: any) => {
        (window as any).__selected = e.detail;
      });
    });

    await page.focus("#sel-trigger");
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.getElementById("sel-pop")!.matches(":popover-open"));
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    expect(await page.textContent("#sel-trigger .hselect-value")).toBe("Beta");
    expect(await page.evaluate(() => (document.querySelector("select") as HTMLSelectElement).value)).toBe("b");
    expect(await page.evaluate(() => (window as any).__selected)).toEqual({ values: ["b"], labels: ["Beta"] });

    await page.evaluate(() => (document.getElementById("f") as HTMLFormElement).reset());
    await page.waitForTimeout(30);
    expect(await page.textContent("#sel-trigger .hselect-value")).toBe("Alpha");
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Combobox: single pick filtering & multiple tags with Backspace removal", async () => {
    const { page, errors } = await newFixturePage(`
      <div class="hcombobox" id="cb-single">
        <input id="cb1" class="hinput" role="combobox" aria-controls="cb1-list" aria-expanded="false" data-name="fruit" data-empty-label="No fruit" />
        <div class="hpopup" id="cb1-pop" popover="manual">
          <ul class="hlistbox" id="cb1-list" role="listbox">
            <li class="hoption" id="f1" role="option" data-value="apple"><span class="hoption-label">Apple</span></li>
            <li class="hoption" id="f2" role="option" data-value="banana"><span class="hoption-label">Banana</span></li>
          </ul>
          <div class="hlistbox-empty" role="status"></div>
        </div>
        <input type="hidden" name="fruit" value="" />
      </div>

      <div class="hcombobox" id="cb-multi" data-multiple>
        <ul class="htag-list">
          <li class="htag-list-more" hidden><span class="htag-list-count"></span><span class="htag-list-rest"></span></li>
        </ul>
        <input id="cb2" class="hinput" role="combobox" aria-controls="cb2-list" aria-expanded="false" data-name="tags" data-free-text data-remove-label="Remove {label}" />
        <div class="hpopup" id="cb2-pop" popover="manual">
          <ul class="hlistbox" id="cb2-list" role="listbox" aria-multiselectable="true">
            <li class="hoption" id="m1" role="option" data-value="js" aria-selected="false"><span class="hoption-label">JavaScript</span></li>
            <li class="hoption" id="m2" role="option" data-value="ts" aria-selected="false"><span class="hoption-label">TypeScript</span></li>
          </ul>
        </div>
      </div>
    `);

    await page.click("#cb1");
    await page.fill("#cb1", "ban");
    expect(await page.isHidden("#f1")).toBe(true);
    expect(await page.isVisible("#f2")).toBe(true);
    await page.click("#f2");
    expect(await page.inputValue("#cb1")).toBe("Banana");
    expect(await page.evaluate(() => (document.querySelector('input[name="fruit"]') as HTMLInputElement).value)).toBe("banana");

    // Multiple free-text comma entry + Backspace removal
    await page.click("#cb2");
    await page.type("#cb2", "Rust,");
    expect(await page.locator("#cb-multi .htag").count()).toBe(1);
    await page.keyboard.press("Backspace");
    expect(await page.locator("#cb-multi .htag").count()).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("CommandMenu: Mod+K shortcut, match highlighting, and harmo:command", async () => {
    const { page, errors } = await newFixturePage(`
      <button id="cmd-btn" class="hbutton" type="button" commandfor="cmd-dlg" data-shortcut="Mod+K">
        Open <kbd class="hkbd">Ctrl+K</kbd>
      </button>
      <dialog id="cmd-dlg" class="hdialog hcommand-menu">
        <input id="cmd-in" class="hinput" role="combobox" aria-controls="cmd-list" data-empty-label="Nothing found" />
        <ul class="hlistbox" id="cmd-list" role="listbox">
          <li class="hoption" id="c1" role="option" data-value="/settings"><span class="hoption-label">Workspace Settings</span></li>
          <li class="hoption" id="c2" role="option" data-value="/billing"><span class="hoption-label">Billing</span></li>
        </ul>
        <div class="hlistbox-empty" role="status"></div>
      </dialog>
    `);

    await page.evaluate(() => {
      (window as any).__cmd = null;
      document.getElementById("cmd-dlg")!.addEventListener("harmo:command", (e: any) => {
        (window as any).__cmd = e.detail.value;
      });
    });

    await page.keyboard.press("Control+k");
    expect(await page.evaluate(() => (document.getElementById("cmd-dlg") as HTMLDialogElement).open)).toBe(true);
    await page.fill("#cmd-in", "bill");
    expect(await page.isHidden("#c1")).toBe(true);
    expect(await page.locator("#c2 mark.hoption-match").textContent()).toBe("Bill");
    await page.click("#c2");
    expect(await page.evaluate(() => (window as any).__cmd)).toBe("/billing");
    await page.waitForFunction(() => !(document.getElementById("cmd-dlg") as HTMLDialogElement).open);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Dialog & Toast: smooth closeDialog and toast() lifecycle", async () => {
    const { page, errors } = await newFixturePage(`
      <dialog id="dlg" class="hdialog">
        <p>Hello modal</p>
        <form method="dialog"><button id="dlg-close" type="submit">Close</button></form>
      </dialog>
      <section class="htoaster" id="toaster" popover="manual">
        <ol class="htoaster-list"></ol>
        <div class="htoaster-announce" role="status"></div>
        <div class="htoaster-announce" role="alert"></div>
      </section>
    `);

    await page.evaluate(() => (document.getElementById("dlg") as HTMLDialogElement).showModal());
    expect(await page.evaluate(() => (document.getElementById("dlg") as HTMLDialogElement).open)).toBe(true);
    await page.evaluate(() => (window as any).Harmo.closeDialog(document.getElementById("dlg")!));
    await page.waitForFunction(() => !(document.getElementById("dlg") as HTMLDialogElement).open);

    await page.evaluate(() => {
      (window as any).__tid = (window as any).Harmo.toast({ status: "success", title: "Saved", duration: 0 });
    });
    expect(await page.locator(".htoast").count()).toBe(1);
    expect(await page.locator(".htoast-title").textContent()).toBe("Saved");
    await page.evaluate(() => (window as any).Harmo.dismissToast((window as any).__tid));
    await page.waitForFunction(() => document.querySelectorAll(".htoast").length === 0);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Password, OtpInput, Search, TextArea counter, and Checkbox indeterminate", async () => {
    const { page, errors } = await newFixturePage(`
      <form id="auth-form">
        <div class="hpassword">
          <input id="pw" class="hinput" type="password" />
          <span class="htooltip-trigger">
            <button id="pw-toggle" class="hpassword-toggle" type="button" aria-controls="pw" aria-pressed="false" data-show-label="Show" data-hide-label="Hide">Eye</button>
            <span class="htooltip" role="tooltip">Show</span>
          </span>
        </div>

        <div class="hotp-input" id="otp">
          <input id="otp-in" class="hinput" maxlength="4" />
          <span class="hotp-input-slot"></span>
          <span class="hotp-input-slot"></span>
          <span class="hotp-input-slot"></span>
          <span class="hotp-input-slot"></span>
        </div>

        <div class="hsearch" id="srch">
          <input id="srch-in" class="hinput" type="search" />
          <button id="srch-clear" class="hsearch-clear" type="button" hidden>Clear</button>
        </div>

        <div class="hfield">
          <textarea id="ta" class="htextarea" maxlength="20" data-counter="{length}/{max} ({left})"></textarea>
          <span id="ta-count" class="htextarea-counter"></span>
        </div>

        <input id="cb-ind" class="hcheckbox" type="checkbox" data-indeterminate />
      </form>
    `);

    // Password
    expect(await page.isHidden("#pw-toggle")).toBe(true);
    await page.fill("#pw", "secret123");
    expect(await page.isVisible("#pw-toggle")).toBe(true);
    await page.click("#pw-toggle");
    expect(await page.getAttribute("#pw", "type")).toBe("text");
    expect(await page.textContent(".hpassword .htooltip")).toBe("Hide");

    // OTP
    expect(await page.getAttribute("#otp", "data-ready")).toBe("");
    await page.evaluate(() => {
      (window as any).__otp = null;
      document.getElementById("otp")!.addEventListener("harmo:complete", (e: any) => {
        (window as any).__otp = e.detail.value;
      });
    });
    await page.click("#otp-in");
    await page.keyboard.type("4829");
    expect(await page.evaluate(() => (window as any).__otp)).toBe("4829");
    expect(await page.locator("#otp .hotp-input-slot[data-filled]").count()).toBe(4);

    // Search
    await page.fill("#srch-in", "harmo");
    expect(await page.isVisible("#srch-clear")).toBe(true);
    await page.click("#srch-clear");
    expect(await page.inputValue("#srch-in")).toBe("");
    expect(await page.isHidden("#srch-clear")).toBe(true);

    // TextArea counter
    expect(await page.textContent("#ta-count")).toBe("0/20 (20)");
    await page.fill("#ta", "hello");
    expect(await page.textContent("#ta-count")).toBe("5/20 (15)");

    // Checkbox indeterminate
    expect(await page.evaluate(() => (document.getElementById("cb-ind") as HTMLInputElement).indeterminate)).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Calendar, DatePicker, TimePicker, and DateFilter", async () => {
    const { page, errors } = await newFixturePage(`
      <div class="hdate-picker" id="dp" data-error-message="Invalid date">
        <input id="dp-in" class="hinput" type="text" />
        <button id="dp-btn" class="hbutton" type="button" popovertarget="dp-pop">Cal</button>
        <input id="dp-hidden" type="hidden" name="date" value="" />
      </div>
      <div class="hpopup" id="dp-pop" popover>
        <div class="hcalendar" id="cal" data-locale="en-US" data-today="2026-11-09">
          <div class="hcalendar-header">
            <button class="hbutton" type="button">Prev</button>
            <span class="hcalendar-title">November 2026</span>
            <button class="hbutton" type="button">Next</button>
          </div>
          <table class="hcalendar-grid">
            <thead><tr><th abbr="Sunday">Su</th><th>Mo</th><th>Tu</th><th>We</th><th>Th</th><th>Fr</th><th>Sa</th></tr></thead>
            <tbody><tr><td><button class="hcalendar-day" type="button" data-date="2026-11-09" tabindex="0">9</button></td></tr></tbody>
          </table>
        </div>
      </div>

      <button id="tp-btn" class="htime-picker" type="button" popovertarget="tp-pop" data-locale="en-US" data-name="time">
        <span class="htime-picker-value" data-placeholder>Pick time</span>
      </button>
      <div class="hpopup" id="tp-pop" popover>
        <div class="htime-picker-column" data-column="hour" role="listbox" tabindex="0">
          <div id="th-14" role="option" data-value="14" aria-selected="false">14</div>
          <div id="th-15" role="option" data-value="15" aria-selected="false">15</div>
        </div>
        <div class="htime-picker-column" data-column="minute" role="listbox" tabindex="0">
          <div id="tm-00" role="option" data-value="0" aria-selected="false">00</div>
          <div id="tm-30" role="option" data-value="30" aria-selected="false">30</div>
        </div>
      </div>
      <input id="tp-hidden" type="hidden" name="time" value="" />
    `);

    // DatePicker typing mask + commit
    await page.click("#dp-in");
    await page.keyboard.type("11092026");
    await page.keyboard.press("Enter");
    expect(await page.inputValue("#dp-in")).toBe("11/09/2026");
    expect(await page.inputValue("#dp-hidden")).toBe("2026-11-09");

    // Open calendar popup & navigate next month
    await page.click("#dp-btn");
    await page.waitForFunction(() => document.getElementById("dp-pop")!.matches(":popover-open"));
    await page.click("#cal .hcalendar-header > .hbutton:last-child");
    expect(await page.textContent("#cal .hcalendar-title")).toContain("December 2026");
    await page.click('#cal [data-date="2026-12-15"]');
    expect(await page.inputValue("#dp-hidden")).toBe("2026-12-15");

    // TimePicker
    await page.click("#tp-btn");
    await page.waitForFunction(() => document.getElementById("tp-pop")!.matches(":popover-open"));
    await page.click("#th-14");
    await page.click("#tm-30");
    expect(await page.inputValue("#tp-hidden")).toBe("14:30");
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("FilterChip + Filters + FilterBar + Tag + TagList", async () => {
    const { page, errors } = await newFixturePage(`
      <div class="hfilters" id="filters">
        <button id="fc" class="hfilter-chip" type="button" popovertarget="fc-pop" data-clear-label="Clear" data-count-label="{count} active">Status</button>
        <div class="hpopup" id="fc-pop" popover>
          <ul class="hlistbox" role="listbox" aria-multiselectable="true">
            <li id="fc-1" class="hoption" role="option" data-value="open" aria-selected="false"><span class="hoption-label">Open</span></li>
            <li id="fc-2" class="hoption" role="option" data-value="closed" aria-selected="false"><span class="hoption-label">Closed</span></li>
          </ul>
        </div>
        <button id="f-reset" class="hfilters-reset" type="button" hidden>Reset</button>
      </div>

      <div class="hfilter-bar" id="fbar">
        <button id="fb1" class="hfilter-bar-item" type="button" aria-pressed="true" data-value="all">All</button>
        <button id="fb2" class="hfilter-bar-item" type="button" aria-pressed="false" data-value="active">Active</button>
      </div>

      <ul class="htag-list" id="tlist" style="width: 240px;" data-more-text="+{count}" data-more-label="{count} more">
        <li><span class="htag" id="tag1">Alpha <button id="rm1" class="htag-remove" data-remove type="button">x</button></span></li>
        <li><span class="htag" id="tag2">BetaVeryLongTagName</span></li>
        <li><span class="htag" id="tag3">GammaVeryLongTagName</span></li>
        <li class="htag-list-more" hidden>
          <span class="htooltip-trigger">
            <button class="htag-list-count" type="button"></button>
            <span class="htooltip" role="tooltip"><span class="htag-list-rest"></span></span>
          </span>
        </li>
      </ul>
    `);

    expect(await page.isHidden("#f-reset")).toBe(true);
    await page.click("#fc");
    await page.click("#fc-1");
    expect(await page.textContent("#fc .hfilter-chip-values")).toContain("Open");
    expect(await page.isVisible("#f-reset")).toBe(true);
    await page.click("#f-reset");
    expect(await page.isHidden("#f-reset")).toBe(true);
    expect(await page.textContent("#fc .hfilter-chip-values")).toBe("");

    await page.click("#fb2");
    expect(await page.getAttribute("#fb2", "aria-pressed")).toBe("true");
    expect(await page.getAttribute("#fb1", "aria-pressed")).toBe("false");

    // TagList overflow + Tag remove
    expect(await page.isVisible("#tlist .htag-list-more")).toBe(true);
    expect(await page.textContent("#tlist .htag-list-count")).toMatch(/^\+\d+$/);
    await page.click("#rm1");
    expect(await page.locator("#tag1").count()).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("Highlight + Mentions, Sidebar, NavigationMenu, Launcher, Composer, FileList, and Table", async () => {
    const { page, errors } = await newFixturePage(`
      <div class="hmentions" id="mentions">
        <div class="hinput-highlight">
          <textarea id="m-field" class="htextarea"></textarea>
          <div class="htextarea-highlight-backdrop" data-pattern="" data-flags="iu"><div></div></div>
        </div>
        <div class="hpopup" id="m-pop" popover="manual" data-trigger="@">
          <ul class="hlistbox" id="m-list" role="listbox">
            <li id="mo-1" class="hoption" role="option" data-value="alice"><span class="hoption-label">Alice</span></li>
            <li id="mo-2" class="hoption" role="option" data-value="bob"><span class="hoption-label">Bob</span></li>
          </ul>
        </div>
      </div>

      <aside class="hsidebar" id="sb">
        <div class="hsidebar-toggle">
          <button id="sb-toggle" class="hsidebar-toggle-button" type="button" aria-labelledby="sb-tip" data-collapse-label="Collapse" data-expand-label="Expand">Toggle</button>
          <span id="sb-tip">Collapse</span>
        </div>
        <div><details class="hsidebar-sub" id="sb-grp" open><summary>Group</summary><div class="hsidebar-sub-list"><a class="hsidebar-sub-item" href="#a">A</a></div></details></div>
      </aside>

      <nav class="hnavigation-menu" id="nav">
        <ul>
          <li>
            <button id="nav-t1" class="hnavigation-menu-trigger" type="button" aria-expanded="false" aria-controls="nav-p1">Products</button>
            <div id="nav-p1" class="hnavigation-menu-panel" inert><div class="hnavigation-menu-rows"><a href="#p">Item</a></div></div>
          </li>
        </ul>
      </nav>

      <div class="hlauncher" id="launch">
        <button id="l-btn" class="hlauncher-button" type="button" aria-expanded="false">Help</button>
        <div id="l-panel" class="hlauncher-panel" tabindex="-1">
          <button id="l-close" type="button" data-launcher-close>Close</button>
        </div>
      </div>

      <form class="hcomposer" id="comp">
        <div class="hcomposer-box">
          <textarea id="comp-in" class="htextarea"></textarea>
          <span class="htooltip-trigger">
            <button id="comp-send" class="hbutton" type="submit" data-send-label="Send" data-stop-label="Stop">
              <span class="hcomposer-send-icons">S</span>
            </button>
            <span class="htooltip">Send</span>
          </span>
        </div>
      </form>

      <ul class="hfile-list" id="flist">
        <li id="fl-1" class="hfile-list-item"><span class="hfile-list-name">doc.pdf</span><button id="fl-rm" class="hfile-list-remove" type="button">x</button></li>
      </ul>

      <div class="htable-scroll" id="tscroll" style="width: 120px; overflow: auto;">
        <table class="htable" aria-label="Metrics" style="width: 400px;"><tbody><tr><td>Wide cell</td></tr></tbody></table>
      </div>
    `);

    // Mentions + Highlight
    await page.click("#m-field");
    await page.keyboard.type("Hi @al");
    await page.waitForFunction(() => document.getElementById("m-pop")!.matches(":popover-open"));
    await page.click("#mo-1");
    expect(await page.inputValue("#m-field")).toBe("Hi @alice ");
    expect(await page.locator(".htextarea-highlight-backdrop mark").textContent()).toBe("@alice");

    // Sidebar collapse closes open details & updates tooltip
    await page.click("#sb-toggle");
    expect(await page.getAttribute("#sb", "data-collapsed")).toBe("");
    expect(await page.evaluate(() => (document.getElementById("sb-grp") as HTMLDetailsElement).open)).toBe(false);
    expect(await page.textContent("#sb-tip")).toBe("Expand");

    // NavigationMenu
    await page.click("#nav-t1");
    expect(await page.getAttribute("#nav", "data-open")).toBe("");
    expect(await page.getAttribute("#nav-t1", "aria-expanded")).toBe("true");
    await page.keyboard.press("Escape");
    expect(await page.getAttribute("#nav", "data-open")).toBeNull();

    // Launcher
    await page.click("#l-btn");
    expect(await page.getAttribute("#l-panel", "data-open")).toBe("");
    await page.click("#l-close");
    expect(await page.getAttribute("#l-panel", "data-open")).toBeNull();

    // Composer
    expect(await page.isDisabled("#comp-send")).toBe(true);
    await page.evaluate(() => {
      (window as any).__submitted = null;
      document.getElementById("comp")!.addEventListener("harmo:submit", (e: any) => {
        (window as any).__submitted = e.detail.text;
      });
    });
    await page.click("#comp-in");
    await page.keyboard.type("Ship it");
    expect(await page.isDisabled("#comp-send")).toBe(false);
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => (window as any).__submitted)).toBe("Ship it");
    expect(await page.inputValue("#comp-in")).toBe("");
    await page.evaluate(() => (window as any).Harmo.setComposerReplying(document.getElementById("comp")!, true));
    expect(await page.getAttribute("#comp-send", "data-stopping")).toBe("");

    // FileList remove
    await page.click("#fl-rm");
    await page.waitForFunction(() => !document.getElementById("fl-1"));

    // Table scroll region accessibility
    expect(await page.getAttribute("#tscroll", "role")).toBe("region");
    expect(await page.getAttribute("#tscroll", "tabindex")).toBe("0");
    expect(await page.getAttribute("#tscroll", "aria-label")).toBe("Metrics");

    expect(errors).toEqual([]);
    await page.close();
  });

  browserTest("DateFilter, Header, TableOfContents, LanguagePicker, DropdownMenu, Copy, Conversation, and FileInput", async () => {
    const { page, errors } = await newFixturePage(`
      <div id="scroll-host" style="height: 200px; overflow: auto;">
        <header id="hdr" class="hheader" style="height: 40px;">Top</header>
        <div style="height: 800px;">Tall content</div>
      </div>

      <nav class="htable-of-contents" id="toc">
        <span class="htable-of-contents-marker"></span>
        <ul class="htable-of-contents-list">
          <li><a class="htable-of-contents-link" href="#sec-a">Section A</a></li>
          <li><a class="htable-of-contents-link" href="#sec-b">Section B</a></li>
        </ul>
      </nav>
      <h2 id="sec-a">Section A</h2>
      <h2 id="sec-b">Section B</h2>

      <button id="lang-btn" class="hbutton hlanguage-picker" type="button" popovertarget="lang-pop">
        <span class="hbutton-label"><span lang="en">English</span></span>
      </button>
      <div class="hpopup" id="lang-pop" popover>
        <ul class="hlistbox" role="listbox">
          <li id="lang-en" class="hoption" role="option" aria-selected="true"><span class="hoption-label"><span lang="en">English</span></span></li>
          <li id="lang-fr" class="hoption" role="option" aria-selected="false"><span class="hoption-label"><span lang="fr">Français</span></span></li>
        </ul>
      </div>

      <button id="dd-btn" class="hbutton" type="button" popovertarget="dd-pop">Menu</button>
      <div class="hpopup" id="dd-pop" popover>
        <ul class="hdropdown-menu" role="menu">
          <li role="none"><button id="dd-1" class="hmenu-item" role="menuitem" type="button">Edit</button></li>
          <li role="none"><button id="dd-2" class="hmenu-item" role="menuitem" type="button">Delete</button></li>
        </ul>
      </div>

      <button id="copy-btn" class="hbutton hcopy" type="button" data-copy="harmo-token" data-copied-label="Copied!">
        <span class="hbutton-label">Copy</span>
      </button>

      <div class="hconversation" id="conv" style="height: 120px; overflow: auto;">
        <ul class="hconversation-list">
          <li class="hmessage" data-from="assistant" style="min-height: 500px;"><div class="hmessage-body"><div class="hmessage-text">Hi</div></div></li>
        </ul>
        <div class="hconversation-latest" id="conv-latest"><button class="hbutton" type="button">Latest</button></div>
      </div>

      <div class="hfile-input" id="fi" data-choose-label="Choose file">
        <label class="hbutton">
          <input id="fi-in" class="hfile-input-control" type="file" />
          <span class="hbutton-label">Choose file</span>
        </label>
        <button id="fi-rm" class="hbutton" type="button" hidden>Remove</button>
      </div>

      <button id="df-chip" class="hfilter-chip" type="button" aria-haspopup="dialog" popovertarget="df-pop" data-start-label="Start date">Due</button>
      <div class="hpopup hdate-filter" id="df-pop" popover>
        <button id="df-cond-btn" class="hselect" type="button" role="combobox" popovertarget="df-cond-pop"><span class="hselect-value">is in the last</span></button>
        <div class="hpopup" id="df-cond-pop" popover>
          <ul class="hlistbox" role="listbox">
            <li class="hoption" role="option" data-value="last" aria-selected="true"><span class="hoption-label">is in the last</span></li>
            <li class="hoption" role="option" data-value="equal" aria-selected="false"><span class="hoption-label">is on</span></li>
            <li class="hoption" role="option" data-value="between" aria-selected="false"><span class="hoption-label">is between</span></li>
            <li class="hoption" role="option" data-value="after" aria-selected="false"><span class="hoption-label">is after</span></li>
            <li class="hoption" role="option" data-value="before" aria-selected="false"><span class="hoption-label">is before</span></li>
          </ul>
        </div>
        <div class="hdate-filter-fields">
          <input id="df-amount" class="hinput" type="text" />
          <button id="df-unit-btn" class="hselect" type="button" role="combobox" popovertarget="df-unit-pop"><span class="hselect-value">days</span></button>
          <div class="hpopup" id="df-unit-pop" popover>
            <ul class="hlistbox" role="listbox">
              <li class="hoption" role="option" data-value="days" aria-selected="true"><span class="hoption-label">days</span></li>
            </ul>
          </div>
        </div>
        <div class="hdate-filter-fields" hidden>
          <div class="hdate-picker">
            <input class="hinput" type="text" aria-label="Date" />
            <button class="hbutton" type="button" popovertarget="df-cal1-pop">Cal</button>
          </div>
          <span class="hdate-filter-and" hidden>and</span>
          <div class="hdate-picker" hidden>
            <input class="hinput" type="text" aria-label="End date" />
            <button class="hbutton" type="button" popovertarget="df-cal2-pop">Cal</button>
          </div>
        </div>
        <div class="hpopup" id="df-cal1-pop" popover>
          <div class="hcalendar" data-locale="en-US" data-today="2026-11-09">
            <div class="hcalendar-header"><button class="hbutton" type="button">P</button><span class="hcalendar-title"></span><button class="hbutton" type="button">N</button></div>
            <table class="hcalendar-grid"><thead><tr><th abbr="Sunday">S</th></tr></thead><tbody><tr><td><button class="hcalendar-day" type="button" data-date="2026-11-09">9</button></td></tr></tbody></table>
          </div>
        </div>
        <div class="hpopup" id="df-cal2-pop" popover>
          <div class="hcalendar" data-locale="en-US" data-today="2026-11-09">
            <div class="hcalendar-header"><button class="hbutton" type="button">P</button><span class="hcalendar-title"></span><button class="hbutton" type="button">N</button></div>
            <table class="hcalendar-grid"><thead><tr><th abbr="Sunday">S</th></tr></thead><tbody><tr><td><button class="hcalendar-day" type="button" data-date="2026-11-09">9</button></td></tr></tbody></table>
          </div>
        </div>
        <div class="hdate-filter-message" data-invalid-message="Bad date" data-order-message="Out of order"></div>
        <div class="hdate-filter-actions">
          <button id="df-clear" class="hbutton" type="button" hidden>Clear</button>
          <button id="df-apply" class="hbutton" type="button">Apply</button>
        </div>
      </div>
    `);

    // Header scroll
    await page.evaluate(() => {
      const el = document.getElementById("scroll-host")!;
      el.scrollTop = 100;
      el.dispatchEvent(new Event("scroll"));
    });
    expect(await page.getAttribute("#hdr", "data-scrolled")).toBe("");

    // TableOfContents
    expect(await page.getAttribute("#toc", "data-ready")).toBe("");
    expect(await page.locator('#toc [aria-current="location"]').count()).toBe(1);

    // LanguagePicker
    await page.evaluate(() => {
      (window as any).__lang = null;
      document.getElementById("lang-btn")!.addEventListener("harmo:language", (e: any) => {
        (window as any).__lang = e.detail.lang;
      });
    });
    await page.click("#lang-btn");
    await page.click("#lang-fr");
    expect(await page.evaluate(() => (window as any).__lang)).toBe("fr");
    expect(await page.textContent("#lang-btn .hbutton-label")).toBe("Français");

    // DropdownMenu
    await page.click("#dd-btn");
    await page.waitForFunction(() => document.getElementById("dd-pop")!.matches(":popover-open"));
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.getElementById("dd-pop")!.matches(":popover-open"));

    // Copy (mock clipboard in headless Chromium)
    await page.evaluate(() => {
      (window as any).__copied = null;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (v: string) => { (window as any).__copied = v; } },
      });
    });
    await page.click("#copy-btn");
    await page.waitForFunction(() => (window as any).__copied === "harmo-token");
    expect(await page.getAttribute("#copy-btn", "data-copied")).toBe("");

    // Conversation scroll away -> Latest button opens -> click jumps back
    await page.evaluate(() => {
      const conv = document.getElementById("conv")!;
      conv.scrollTop = 0;
      conv.dispatchEvent(new Event("scroll"));
    });
    expect(await page.getAttribute("#conv-latest", "data-open")).toBe("");

    // FileInput
    await page.setInputFiles("#fi-in", { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    expect(await page.textContent("#fi .hbutton-label")).toBe("notes.txt");
    expect(await page.isVisible("#fi-rm")).toBe(true);
    await page.click("#fi-rm");
    expect(await page.textContent("#fi .hbutton-label")).toBe("Choose file");

    // DateFilter
    await page.evaluate(() => {
      (window as any).__df = null;
      document.getElementById("df-chip")!.addEventListener("harmo:date-filter", (e: any) => {
        (window as any).__df = e.detail;
      });
    });
    await page.click("#df-chip");
    await page.waitForFunction(() => document.getElementById("df-pop")!.matches(":popover-open"));
    await page.fill("#df-amount", "7");
    await page.click("#df-apply");
    const dfVal = await page.evaluate(() => (window as any).__df);
    expect(dfVal).not.toBeNull();
    expect(typeof dfVal.gte).toBe("number");
    expect(typeof dfVal.lte).toBe("number");
    expect(dfVal.lte - dfVal.gte).toBeGreaterThanOrEqual(7 * 86400 - 2);
    expect(await page.locator("#df-chip .hfilter-chip-value").count()).toBe(1);

    expect(errors).toEqual([]);
    await page.close();
  });
});
