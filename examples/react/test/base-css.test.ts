import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// base.css: the page's margin, font, text color, and background, and room for
// its scrollbar, optional and at no specificity, so any rule of an app's for
// html or body wins; index.css, which every app loads, leaves them out.
const dist = join(import.meta.dir, "..", "..", "..", "packages", "css", "dist");
const base = readFileSync(join(dist, "base.css"), "utf8");
const index = readFileSync(join(dist, "index.css"), "utf8");

test("base.css sets the page's margin, font, color, and background under :where(body), and index.css doesn't", () => {
  const body = /:where\(body\)\s*\{([^}]*)\}/.exec(base)?.[1] ?? "";
  for (const declaration of [
    "margin: 0",
    "font-family: var(--harmo-font-family)",
    "color: var(--harmo-color-text)",
    "background-color: var(--harmo-color-background)",
  ]) {
    expect(body).toContain(declaration);
  }
  expect(index).not.toContain(":where(body)");
});

test("base.css keeps room for the page's scrollbar under :where(html), and index.css doesn't", () => {
  const html = /:where\(html\)\s*\{([^}]*)\}/.exec(base)?.[1] ?? "";
  expect(html).toContain("scrollbar-gutter: stable");
  expect(index).not.toContain("scrollbar-gutter");
});
