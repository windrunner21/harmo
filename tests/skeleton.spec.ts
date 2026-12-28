import { expect, type Locator, type Page } from "@playwright/test";
import { boxes, example, onEachPlayground, test } from "./playgrounds.ts";

// What docs/components/skeleton.md says: standalone shapes (rect, text,
// multi-line text with 70% last line, circle defaulting to --harmo-avatar-size),
// GPU-composited ::after shimmer (off with data-static or reduced motion,
// mirrored in RTL), inline wrapper keeping exact intrinsic dimensions and
// fading in over 200ms on reveal with no initial replay fade, SkeletonRegion
// dimming to 0.55 over 150ms while staying interactive, contrast on tinted
// Cards, and forced-colors border fallback.
const shimmerOf = (element: Locator) =>
  element.evaluate((node) => {
    const style = getComputedStyle(node, "::after");
    return {
      content: style.content,
      display: style.display,
      animationName: style.animationName,
      animationDuration: style.animationDuration,
    };
  });

const token = (page: Page, name: string) =>
  page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().replaceAll(" ", ""), name);

onEachPlayground("skeleton", () => {
  test("standalone shapes match their geometry: rect, single and multi-line text, and circles", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "skeleton-shapes");
    const rect = container.locator(".hskeleton").nth(0);
    const text = container.locator('.hskeleton[data-shape="text"]:not([data-lines])');
    const multiline = container.locator(".hskeleton[data-lines]");
    const defaultCircle = container.locator('.hskeleton[data-shape="circle"]').nth(0);
    const smallCircle = container.locator('.hskeleton[data-shape="circle"]').nth(1);

    const [rectBox, textBox, defaultCircleBox, smallCircleBox] = await boxes(rect, text, defaultCircle, smallCircle);
    expect(Math.round(rectBox.height)).toBe(120);
    expect(Math.round(textBox.height)).toBe(16);
    expect([Math.round(defaultCircleBox.width), Math.round(defaultCircleBox.height)]).toEqual([40, 40]);
    expect([Math.round(smallCircleBox.width), Math.round(smallCircleBox.height)]).toEqual([32, 32]);
    await expect(defaultCircle).toHaveCSS("border-radius", "999px");

    const lines = multiline.locator(".hskeleton-line");
    await expect(lines).toHaveCount(3);
    const [firstLine, lastLine] = await boxes(lines.nth(0), lines.nth(2));
    expect(lastLine.width / firstLine.width).toBeCloseTo(0.7, 1);

    // Setting only --hskeleton-width on a circle keeps it square.
    const singleAxis = await container.locator(".play-demo").evaluate((demo) => {
      const circle = document.createElement("span");
      circle.className = "hskeleton";
      circle.dataset.shape = "circle";
      circle.style.setProperty("--hskeleton-width", "28px");
      demo.append(circle);
      const box = circle.getBoundingClientRect();
      circle.remove();
      return [Math.round(box.width), Math.round(box.height)];
    });
    expect(singleAxis).toEqual([28, 28]);
  });

  test("the shimmer runs via GPU-composited ::after, reverses in RTL, and stops with data-static or reduced motion", { tag: "@css" }, async ({ page }) => {
    const shapes = await example(page, "skeleton-shapes");
    const rect = shapes.locator(".hskeleton").first();
    const line = shapes.locator(".hskeleton-line").first();

    expect(await shimmerOf(rect)).toMatchObject({ animationName: "hskeleton-shimmer", animationDuration: "1.6s" });
    expect(await shimmerOf(line)).toMatchObject({ animationName: "hskeleton-shimmer", animationDuration: "1.6s" });

    // Right-to-left reverses the sweep direction.
    await shapes.locator(".play-demo").evaluate((node) => node.setAttribute("dir", "rtl"));
    expect((await shimmerOf(rect)).animationName).toBe("hskeleton-shimmer-rtl");
    expect((await shimmerOf(line)).animationName).toBe("hskeleton-shimmer-rtl");
    await shapes.locator(".play-demo").evaluate((node) => node.removeAttribute("dir"));

    const staticDemo = await example(page, "skeleton-static");
    expect((await shimmerOf(staticDemo.locator(".hskeleton").first())).content).toBe("none");
    expect((await shimmerOf(staticDemo.locator(".hskeleton-line").first())).content).toBe("none");

    await page.emulateMedia({ reducedMotion: "reduce" });
    expect((await shimmerOf(rect)).display).toBe("none");
    expect((await shimmerOf(line)).display).toBe("none");
  });

  test("wrapping content preserves exact dimensions while loading, hides and makes it inert, then fades it in with no replay on already-loaded mounts", async ({ page }) => {
    const container = await example(page, "skeleton-wrapping-content");
    const toggle = container.getByRole("button", { name: "Reveal content" });
    const loadingWrap = container.locator(".hskeleton-wrap").nth(0);
    const loadingContent = loadingWrap.locator(":scope > .hskeleton-content");
    const loadedWrap = container.locator(".hskeleton-wrap").nth(1);
    const loadedContent = loadedWrap.locator(":scope > .hskeleton-content");

    // Mounted loaded: immediately visible at opacity 1 with no overlay or running fade.
    await expect(loadedWrap).not.toHaveAttribute("aria-busy");
    await expect(loadedWrap.locator(":scope > .hskeleton-overlay")).toHaveCount(0);
    await expect(loadedContent).toHaveCSS("opacity", "1");
    expect(await loadedContent.evaluate((node) => node.getAnimations().length)).toBe(0);

    // Mounted loading: busy, inert, hidden content, overlay covering exact footprint.
    await expect(loadingWrap).toHaveAttribute("aria-busy", "true");
    await expect(loadingContent).toHaveAttribute("aria-hidden", "true");
    expect(await loadingContent.evaluate((node) => (node as HTMLElement).inert)).toBe(true);
    await expect(loadingContent).toHaveCSS("visibility", "hidden");
    await expect(loadingContent).toHaveCSS("opacity", "0");
    const overlay = loadingWrap.locator(":scope > .hskeleton-overlay");
    await expect(overlay).toBeVisible();
    const [beforeBox, overlayBox] = await boxes(loadingWrap, overlay);
    expect(Math.round(overlayBox.width)).toBe(Math.round(beforeBox.width));
    expect(Math.round(overlayBox.height)).toBe(Math.round(beforeBox.height));

    // Reveal: overlay disappears, content fades in over 200ms ease-out-cubic with zero layout shift.
    const curve = await token(page, "--harmo-ease-out-cubic");
    await toggle.click();
    await expect(loadingWrap).not.toHaveAttribute("aria-busy");
    await expect(loadingContent).not.toHaveAttribute("aria-hidden");
    expect(await loadingContent.evaluate((node) => (node as HTMLElement).inert)).toBe(false);
    await expect(loadingWrap.locator(":scope > .hskeleton-overlay")).toHaveCount(0);
    await expect(loadingContent).toHaveCSS("transition-property", "opacity");
    await expect(loadingContent).toHaveCSS("transition-duration", "0.2s");
    expect(await loadingContent.evaluate((node) => getComputedStyle(node).transitionTimingFunction.replaceAll(" ", ""))).toBe(curve);
    await expect(loadingContent).toHaveCSS("opacity", "1");

    const [afterBox] = await boxes(loadingWrap);
    expect(Math.round(afterBox.width)).toBe(Math.round(beforeBox.width));
    expect(Math.round(afterBox.height)).toBe(Math.round(beforeBox.height));
  });

  test("wrapper --hskeleton-width and --hskeleton-height constrain only while loading, leaving loaded content unconstrained", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "skeleton-wrapping-content");
    const result = await container.locator(".play-demo").evaluate((demo) => {
      const host = document.createElement("div");
      host.style.cssText = "display: flex; align-items: center; gap: 12px";

      const wrap = document.createElement("div");
      wrap.className = "hskeleton-wrap";
      wrap.setAttribute("aria-busy", "true");
      wrap.style.setProperty("--hskeleton-width", "96px");
      wrap.style.setProperty("--hskeleton-height", "20px");
      const content = document.createElement("div");
      content.className = "hskeleton-content";
      content.inert = true;
      content.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.style.cssText = "display: inline-block; white-space: nowrap; inline-size: 200px; block-size: 28px";
      label.textContent = "Not enabled — upgrade plan";
      content.append(label);
      const overlay = document.createElement("span");
      overlay.className = "hskeleton hskeleton-overlay";
      overlay.setAttribute("aria-hidden", "true");
      wrap.append(content, overlay);

      // Empty content while loading should still get a non-zero default height.
      const emptyWrap = document.createElement("div");
      emptyWrap.className = "hskeleton-wrap";
      emptyWrap.setAttribute("aria-busy", "true");
      emptyWrap.style.setProperty("--hskeleton-width", "96px");
      const emptyContent = document.createElement("div");
      emptyContent.className = "hskeleton-content";
      const emptyOverlay = document.createElement("span");
      emptyOverlay.className = "hskeleton hskeleton-overlay";
      emptyOverlay.setAttribute("aria-hidden", "true");
      emptyWrap.append(emptyContent, emptyOverlay);

      host.append(wrap, emptyWrap);
      demo.append(host);

      const busyBox = wrap.getBoundingClientRect();
      const overlayBox = overlay.getBoundingClientRect();
      const emptyBox = emptyWrap.getBoundingClientRect();

      wrap.removeAttribute("aria-busy");
      content.inert = false;
      content.removeAttribute("aria-hidden");
      const loadedBox = wrap.getBoundingClientRect();

      host.remove();
      return {
        busyW: Math.round(busyBox.width),
        busyH: Math.round(busyBox.height),
        overlayW: Math.round(overlayBox.width),
        overlayH: Math.round(overlayBox.height),
        emptyW: Math.round(emptyBox.width),
        emptyH: Math.round(emptyBox.height),
        loadedW: Math.round(loadedBox.width),
        loadedH: Math.round(loadedBox.height),
      };
    });

    expect([result.busyW, result.busyH]).toEqual([96, 20]);
    expect([result.overlayW, result.overlayH]).toEqual([96, 20]);
    expect([result.emptyW, result.emptyH]).toEqual([96, 16]);
    expect(result.loadedW).toBe(200);
    expect(result.loadedH).toBe(28);
  });

  test("SkeletonRegion dims stale content to 0.55 over 150ms while refreshing and keeps it interactive", async ({ page }) => {
    const container = await example(page, "skeleton-revalidating-a-region");
    const toggle = container.getByRole("button", { name: "Start refreshing" });
    const region = container.locator(".hskeleton-region");

    await expect(region).not.toHaveAttribute("aria-busy");
    await expect(region).toHaveCSS("opacity", "1");
    await expect(region).toHaveCSS("transition-duration", "0.15s");

    await toggle.click();
    await expect(region).toHaveAttribute("aria-busy", "true");
    await expect(region).toHaveCSS("opacity", "0.55");
    await expect(region).toHaveCSS("pointer-events", "auto");

    await container.getByRole("button", { name: "Finish refreshing" }).click();
    await expect(region).not.toHaveAttribute("aria-busy");
    await expect(region).toHaveCSS("opacity", "1");
  });

  test("on a default tinted Card, the skeleton background reads distinctly from the card surface", { tag: "@css" }, async ({ page }) => {
    const container = await example(page, "skeleton-dashboard-compositions");
    const card = container.locator(".hcard").first();
    const bar = card.locator(".hskeleton").first();
    const [cardBg, barBg] = await Promise.all([
      card.evaluate((node) => getComputedStyle(node).backgroundColor),
      bar.evaluate((node) => getComputedStyle(node).backgroundColor),
    ]);
    expect(barBg).not.toBe("rgba(0, 0, 0, 0)");
    expect(barBg).not.toBe(cardBg);
  });

  test("with reduced motion, opacity transitions for loaded reveal and region dimming remain", { tag: "@css" }, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const wrapDemo = await example(page, "skeleton-wrapping-content");
    const content = wrapDemo.locator(".hskeleton-wrap").nth(1).locator(":scope > .hskeleton-content");
    await expect(content).toHaveCSS("transition-property", "opacity");
    await expect(content).toHaveCSS("transition-duration", "0.2s");

    const regionDemo = await example(page, "skeleton-revalidating-a-region");
    const region = regionDemo.locator(".hskeleton-region");
    await expect(region).toHaveCSS("transition-property", "opacity");
    await expect(region).toHaveCSS("transition-duration", "0.15s");
  });

  test("in forced colors, placeholders draw a GrayText border with transparent fill and no shimmer", { tag: "@css" }, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium emulates forced colors");
    await page.emulateMedia({ forcedColors: "active" });
    const container = await example(page, "skeleton-shapes");
    const rect = container.locator(".hskeleton").first();
    const line = container.locator(".hskeleton-line").first();
    const gray = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.forcedColorAdjust = "none";
      probe.style.color = "GrayText";
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    for (const part of [rect, line]) {
      await expect(part).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(part).toHaveCSS("border-top-width", "1px");
      await expect(part).toHaveCSS("border-top-color", gray);
      expect((await shimmerOf(part)).display).toBe("none");
    }
  });
});
