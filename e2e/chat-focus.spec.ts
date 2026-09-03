import { expect, test } from "@playwright/test";
import portfolio from "../content/portfolio.json" with { type: "json" };

test("the first screen makes asking a question immediately discoverable", async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const composer = page.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
    await expect(composer).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: portfolio.chat.prompts[0], exact: true })).toBeInViewport({ ratio: 1 });
    expect(await composer.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
  }
});
