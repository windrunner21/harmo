import { expect, type Locator, type Page } from "@playwright/test";
import { example, onEachPlayground, test } from "./playgrounds.ts";

const pageOf = (container: Locator) => container.locator('[style*="overflow-y"]');
const scrollTo = (page: Locator, top: number) => page.evaluate((node, top) => node.scrollTo({ top }), top);

// What docs/components/header.md says: it stays at the top as the page
// scrolls, with a hairline once it has; with data-scroll="hide", it hides as
// you scroll down, past its height, and comes back as you scroll up, or as
// focus comes into it; with "away", it scrolls away; with data-transparent,
// it's clear until the page scrolls.
const restyle = async (page: Page, part: Locator) => {
  await page.addStyleTag({ content: ".site-part { color: rgb(1, 2, 3); }" });
  await part.evaluate((node) => node.classList.add("site-part"));
  await expect(part).toHaveCSS("color", "rgb(1, 2, 3)");
};

onEachPlayground("header", () => {
  test("it stays at the top, and has the hairline once the page has scrolled", async ({ page }) => {
    const container = await example(page, "header-default");
    const header = container.locator(".hheader");
    await expect(header).not.toHaveAttribute("data-scrolled");
    await scrollTo(pageOf(container), 120);
    await expect(header).toHaveAttribute("data-scrolled", "");
    await scrollTo(pageOf(container), 0);
    await expect(header).not.toHaveAttribute("data-scrolled");
  });

  test("hiding, it goes as you scroll down past it, and comes back as you scroll up, or as focus comes into it", async ({ page }) => {
    const container = await example(page, "header-hides-as-you-scroll-down");
    const header = container.locator(".hheader");
    const scroller = pageOf(container);
    await scrollTo(scroller, 30);
    await expect(header).not.toHaveAttribute("data-hidden");
    await scrollTo(scroller, 200);
    await expect(header).toHaveAttribute("data-hidden", "");
    await scrollTo(scroller, 150);
    await expect(header).not.toHaveAttribute("data-hidden");
    await scrollTo(scroller, 260);
    await expect(header).toHaveAttribute("data-hidden", "");
    await header.getByRole("link", { name: "Shop" }).focus();
    await scrollTo(scroller, 320);
    await expect(header).not.toHaveAttribute("data-hidden");
  });

  test("hiding follows the scroll, and settles to whichever is nearer where it stops", async ({ page }) => {
    const container = await example(page, "header-hides-as-you-scroll-down");
    const header = container.locator(".hheader");
    const scroller = pageOf(container);
    await scrollTo(scroller, 200);
    await expect(header).toHaveAttribute("data-hidden", "");
    // Back 15px of its 55: still more hidden than shown, so it settles away.
    await scrollTo(scroller, 185);
    await expect(header).toHaveAttribute("data-hidden", "");
    await expect(header).not.toHaveAttribute("data-settling");
    // Back 40px: more shown, so it settles in view.
    await scrollTo(scroller, 145);
    await expect(header).not.toHaveAttribute("data-hidden");
    await expect(header).not.toHaveAttribute("data-settling");
    await expect.poll(() => header.evaluate((node) => getComputedStyle(node).translate)).toBe("none");
  });

  test("near the top, it stays where the scroll put it", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "header-hides-as-you-scroll-down");
    const header = container.locator(".hheader");
    await scrollTo(pageOf(container), 20);
    await expect.poll(() => header.evaluate((node) => getComputedStyle(node).translate)).toBe("0px -20px");
    await expect(header).not.toHaveAttribute("data-hidden");
  });

  test("the positions: staying at the top, moved away when hidden but not with focus, and scrolling away", { tag: "@css" }, async ({ page }) => {
    const stays = await example(page, "header-default");
    await scrollTo(pageOf(stays), 150);
    const [frame, bar] = await Promise.all([pageOf(stays).boundingBox(), stays.locator(".hheader").boundingBox()]);
    expect(Math.round(bar!.y)).toBe(Math.round(frame!.y + 1));

    const hides = await example(page, "header-hides-as-you-scroll-down");
    const header = hides.locator(".hheader");
    await scrollTo(pageOf(hides), 200);
    await expect(header).toHaveAttribute("data-hidden", "");
    await expect.poll(async () => (await header.evaluate((node) => getComputedStyle(node).translate))).toBe("0px -100%");
    await header.getByRole("link", { name: "Shop" }).focus();
    await expect.poll(async () => (await header.evaluate((node) => getComputedStyle(node).translate))).toBe("none");

    const away = await example(page, "header-scrolls-away");
    await scrollTo(pageOf(away), 150);
    const [awayFrame, awayBar] = await Promise.all([pageOf(away).boundingBox(), away.locator(".hheader").boundingBox()]);
    expect(awayBar!.y + awayBar!.height).toBeLessThan(awayFrame!.y);
  });

  test("clear over a hero until the page scrolls, then frosted", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "header-clear-over-a-hero");
    const header = container.locator(".hheader");
    const surface = () =>
      header.evaluate((node) => {
        const style = getComputedStyle(node, "::before");
        return { backgroundColor: style.backgroundColor, backdropFilter: style.backdropFilter };
      });
    await expect.poll(surface).toEqual({ backgroundColor: "rgba(0, 0, 0, 0)", backdropFilter: "none" });
    await scrollTo(pageOf(container), 120);
    await expect(header).toHaveAttribute("data-scrolled", "");
    await expect.poll(async () => (await surface()).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await expect.poll(async () => (await surface()).backdropFilter).not.toBe("none");
  });

  test("a tooltip inside the header opens 8px below its trigger rather than clamped inside the bar", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "header-default");
    const actions = container.locator(".hheader-actions");
    await actions.evaluate((node) => {
      const wrap = document.createElement("span");
      wrap.className = "htooltip-trigger";
      wrap.setAttribute("data-open", "");
      wrap.innerHTML =
        '<button class="hbutton" data-variant="tertiary" data-shape="circle" type="button" aria-labelledby="header-tip-test">?</button>' +
        '<span class="htooltip" role="tooltip" id="header-tip-test">Help and support</span>';
      node.prepend(wrap);
    });
    const trigger = actions.locator("#header-tip-test").locator("xpath=..").locator("button");
    const tooltip = actions.locator("#header-tip-test");
    await expect(tooltip).toBeVisible();
    const [buttonBox, tipBox] = await Promise.all([trigger.boundingBox(), tooltip.boundingBox()]);
    expect(tipBox!.y - (buttonBox!.y + buttonBox!.height)).toBeCloseTo(8, 0);
  });

  test("a name over a tagline: the tagline under it, smaller and lighter, and the link named with a space between them", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "header-a-name-over-a-line");
    await expect(container.getByRole("link", { name: "Alex Kim Product engineer" })).toBeVisible();
    const name = container.locator(".hheader-brand-name");
    const tagline = container.locator(".hheader-brand-tagline");
    const [whole, line] = [await name.boundingBox(), await tagline.boundingBox()];
    expect(line!.x).toBeCloseTo(whole!.x, 0);
    expect(line!.y).toBeGreaterThan(whole!.y + 10);
    await expect(tagline).toHaveCSS("font-size", "13px");
    await expect(tagline).toHaveCSS("font-weight", "400");
  });

  test("one class of yours on the brand's link restyles it", { tag: "@css" }, async ({ page }) => {
    await restyle(page, (await example(page, "header-default")).locator(".hheader-brand > a"));
  });

  test("as wide as --harmo-page-width, padded by --harmo-page-padding, as a page's own container can be", { tag: "@css" }, async ({ page }) => {
    const header = (await example(page, "header-default")).locator(".hheader-bar");
    await expect(header).toHaveCSS("max-inline-size", "1200px");
    await page.evaluate(() => {
      document.documentElement.style.setProperty("--harmo-page-width", "40rem");
      document.documentElement.style.setProperty("--harmo-page-padding", "2rem");
    });
    await expect(header).toHaveCSS("max-inline-size", "640px");
    await expect(header).toHaveCSS("padding-inline-start", "32px");
  });

  test("a Harmo Link as the brand keeps the brand's look", { tag: "@css" }, async ({ page }) => {
    const link = (await example(page, "header-default")).locator(".hheader-brand > a");
    const before = await link.evaluate((node) => [getComputedStyle(node).color, getComputedStyle(node).textDecorationLine]);
    await link.evaluate((node) => {
      (node as HTMLElement).style.transition = "none";
      node.classList.add("hlink");
    });
    expect(await link.evaluate((node) => [getComputedStyle(node).color, getComputedStyle(node).textDecorationLine])).toEqual(before);
  });
});
