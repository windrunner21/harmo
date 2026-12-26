import { expect, type Page } from "@playwright/test";
import { example, onEachPlayground, test } from "./playgrounds.ts";

// What docs/components/kbd.md says, on the Kbd page: on a filled button, the
// key is an outline in the label's color, on the button's own fill; on any
// other button, it keeps its own background. Only CSS decides it, so it's
// tested on the HTML playground.
const background = (page: Page, token: string) =>
  page.evaluate((token) => {
    const probe = document.createElement("i");
    probe.style.backgroundColor = `var(${token})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, token);

onEachPlayground("kbd", () => {
  test("on a filled button, the key is an outline in the label's color; on a secondary one, it keeps its background", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "kbd-on-a-button");
    const create = container.getByRole("button", { name: "Create" });
    const filled = create.locator(".hkbd");
    await expect(filled).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(filled).toHaveCSS("color", await create.locator(".hbutton-label").evaluate((node) => getComputedStyle(node).color));

    const secondary = container.getByRole("button", { name: "Export" }).locator(".hkbd");
    await expect(secondary).toHaveCSS("background-color", await background(page, "--harmo-color-background"));
  });

  test("single-character keys stay square and centered while longer labels grow to fit", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "kbd-shortcuts");
    const sizes = await container.locator(".play-demo").evaluate((demo) => {
      const slash = document.createElement("kbd");
      slash.className = "hkbd";
      slash.textContent = "/";
      demo.append(slash);
      const slashBox = slash.getBoundingClientRect();
      const style = getComputedStyle(slash);
      const result = {
        slashWidth: slashBox.width,
        slashHeight: slashBox.height,
        justifyContent: style.justifyContent,
      };
      slash.remove();
      return result;
    });
    expect(sizes.slashWidth).toBeCloseTo(sizes.slashHeight, 0);
    expect(sizes.justifyContent).toBe("center");

    const enter = (await example(page, "kbd-in-text")).locator(".hkbd").first();
    const enterBox = await enter.boundingBox();
    expect(enterBox!.width).toBeGreaterThan(enterBox!.height);
  });
});
