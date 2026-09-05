import { expect, test } from "@playwright/test";
import portfolio from "../content/portfolio.json" with { type: "json" };

test("an oversized draft is explained without poisoning the next question", async ({ page }) => {
  await page.goto("/");
  const composer = page.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
  await composer.fill("Test job description. ".repeat(110));
  await page.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
  await expect(page.getByRole("alert").filter({ hasText: "2,000" })).toBeVisible();
  await expect(composer).not.toBeEmpty();
  await expect(page.locator(".chat-entry-user")).toHaveCount(0);
  await composer.fill("What did Victor build at Saaf?");
  await page.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.locator(".chat-entry-assistant").last()).not.toContainText("couldn't");
  await expect(page.locator(".chat-entry-assistant").last().locator(".chat-project-card").first()).toBeVisible();
});

test("starting over cancels a pending answer and restores the composer", async ({ page }) => {
  let releaseResponse: (() => void) | undefined;
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => { releaseResponse = resolve; });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: "Old answer that must not return after reset.",
        blocks: [{ type: "projectDetail", project: portfolio.projects[0] }],
        suggestions: [],
        source: "openrouter",
      }),
    }).catch(() => undefined);
  });
  await page.goto("/");
  const composer = page.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
  await composer.fill("Open the AI knowledge platform case study");
  await page.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
  await expect.poll(() => Boolean(releaseResponse)).toBe(true);

  try {
    await page.getByRole("button", { name: portfolio.copy.chat.resetLabel }).click();
    await expect(composer).toBeEnabled({ timeout: 1_000 });
    await expect(page.getByRole("status")).toHaveCount(0);
  } finally {
    releaseResponse?.();
    await page.unrouteAll({ behavior: "wait" });
  }

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Old answer that must not return after reset.")).toHaveCount(0);
  await expect(page.locator(".chat-entry")).toHaveCount(1);
});

test("rate limiting explains when to retry and keeps the draft editable", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({ status: 429, headers: { "Retry-After": "17" }, contentType: "application/json", body: JSON.stringify({ error: portfolio.copy.api.rateLimited }) }));
  await page.goto("/");
  const composer = page.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
  await composer.fill("What did Victor build at Saaf?");
  await page.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
  await expect(page.getByRole("alert").filter({ hasText: "17 seconds" })).toBeVisible();
  await expect(composer).toHaveValue("What did Victor build at Saaf?");
  await expect(composer).toBeEnabled();
  await expect(page.locator(".chat-entry-user")).toHaveCount(0);
});
