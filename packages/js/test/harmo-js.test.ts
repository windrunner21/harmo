import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

const MODULES = [
  "auto",
  "button",
  "calendar",
  "checkbox",
  "combobox",
  "command-menu",
  "composer",
  "conversation",
  "copy",
  "date-filter",
  "date-picker",
  "dialog",
  "drag-files",
  "drop-zone",
  "dropdown-menu",
  "file-input",
  "file-list",
  "filter-bar",
  "filter-chip",
  "filters",
  "footer",
  "header",
  "highlight",
  "index",
  "language-picker",
  "launcher",
  "listbox",
  "mentions",
  "menu-button",
  "navigation-menu",
  "otp-input",
  "password",
  "popup",
  "search",
  "select",
  "sidebar",
  "table",
  "table-of-contents",
  "tabs",
  "tag",
  "tag-list",
  "textarea",
  "time-picker",
  "toast",
  "tooltip",
];

describe("@harmo-ui/js build artifacts", () => {
  test("ships ESM, CJS, declarations, and browser bundle for every module", () => {
    for (const name of MODULES) {
      expect(existsSync(join(root, `dist/esm/${name}.js`))).toBe(true);
      expect(existsSync(join(root, `dist/esm/${name}.d.ts`))).toBe(true);
      expect(existsSync(join(root, `dist/cjs/${name}.js`))).toBe(true);
      expect(existsSync(join(root, `dist/cjs/${name}.d.ts`))).toBe(true);
    }
    expect(existsSync(join(root, "dist/cjs/package.json"))).toBe(true);
    expect(existsSync(join(root, "dist/harmo.min.js"))).toBe(true);
  });

  test("exports every subpath in package.json pointing to existing files", () => {
    for (const [subpath, target] of Object.entries(pkg.exports as Record<string, unknown>)) {
      if (typeof target === "string") {
        expect(existsSync(join(root, target))).toBe(true);
        continue;
      }
      const entry = target as { import?: { types: string; default: string }; require?: { types: string; default: string } };
      if (entry.import) {
        expect(existsSync(join(root, entry.import.default))).toBe(true);
        expect(existsSync(join(root, entry.import.types))).toBe(true);
      }
      if (entry.require) {
        expect(existsSync(join(root, entry.require.default))).toBe(true);
        expect(existsSync(join(root, entry.require.types))).toBe(true);
      }
      expect(subpath.length).toBeGreaterThan(0);
    }
  });

  test("exports every initializer and helper from the ESM entry", async () => {
    const mod = await import(join(root, "dist/esm/index.js"));
    for (const name of [
      "initHarmo",
      "initButton",
      "changeButtonWidth",
      "setButtonLoading",
      "initCalendar",
      "setCalendarDate",
      "initCheckbox",
      "initCombobox",
      "initCommandMenu",
      "initComposer",
      "setComposerReplying",
      "initConversation",
      "initCopy",
      "initDateFilter",
      "initDatePicker",
      "setDatePickerValue",
      "initDialog",
      "closeDialog",
      "watchFileDrop",
      "initDropZone",
      "initDropdownMenu",
      "initFileInput",
      "initFileList",
      "removeFileListRow",
      "initFilterBar",
      "initFilterChip",
      "initFilters",
      "initFooter",
      "initHeader",
      "initHighlight",
      "redrawHighlight",
      "initLanguagePicker",
      "initLauncher",
      "initListbox",
      "initMentions",
      "initMenuButton",
      "initNavigationMenu",
      "initOtpInput",
      "initPassword",
      "initPopup",
      "initSearch",
      "initSelect",
      "setSelectValue",
      "initSidebar",
      "initTable",
      "initTableOfContents",
      "initTabs",
      "initTag",
      "initTagList",
      "initTextArea",
      "initTimePicker",
      "initToaster",
      "toast",
      "dismissToast",
      "initTooltip",
    ]) {
      expect(typeof mod[name]).toBe("function");
    }
  });

  test("declares zero runtime dependencies in package.json", () => {
    expect(pkg.dependencies).toBeUndefined();
  });
});
