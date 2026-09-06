import { expect, test, type Page } from "@playwright/test";
import portfolio from "../content/portfolio.json" with { type: "json" };

async function submitDraft(page: Page) {
  const send = page.getByRole("button", { name: portfolio.copy.chat.sendLabel });
  await expect(send).toBeEnabled();
  await send.click();
}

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

test("the static welcome is not sent to the model as conversation history", async ({ page }) => {
  let submittedHistory: unknown;
  await page.route("**/api/chat", (route) => {
    submittedHistory = route.request().postDataJSON().history;
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: "Select a role and priority.",
        blocks: [{ type: "roleFitForm" }],
        suggestions: [],
        source: "openrouter",
      }),
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: portfolio.chat.prompts[3], exact: true }).click();
  await expect(page.getByText("Select a role and priority.", { exact: true })).toBeVisible();

  expect(submittedHistory).toEqual([]);
});

test("a long answer starts at its beginning and older suggestions do not accumulate", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ message: "Start reading the comparison here.", blocks: [{ type: "projectComparison", projects: portfolio.projects.slice(0, 2) }], suggestions: ["How does the loan assistant work?", "What did Victor build himself?"], source: "openrouter" }),
  }));
  await page.goto("/");
  await page.getByRole("button", { name: portfolio.chat.prompts[2], exact: true }).click();
  await expect(page.getByText("Start reading the comparison here.", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("group", { name: portfolio.copy.chat.suggestedQuestionsLabel })).toHaveCount(1);
  await expect(page.getByRole("button", { name: portfolio.chat.prompts[0], exact: true })).toHaveCount(0);
});

test("the bounded conversation can be focused and scrolled with the keyboard", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      message: "A long model answer. ".repeat(80),
      blocks: [],
      suggestions: [],
      source: "openrouter",
    }),
  }));
  await page.goto("/");
  await page.getByRole("button", { name: portfolio.chat.prompts[0], exact: true }).click();
  const history = page.getByRole("log", { name: portfolio.copy.chat.historyLabel });
  await expect(history).toBeVisible();
  await history.evaluate((element) => { element.scrollTop = 0; });
  await history.focus();
  await history.press("PageDown");
  await expect.poll(() => history.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

test("a conversation is not cached across a page reload", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      message: portfolio.projects[0].summary,
      blocks: [],
      suggestions: [],
      source: "openrouter",
    }),
  }));
  await page.goto("/");
  await page.getByRole("button", { name: portfolio.chat.prompts[0], exact: true }).click();
  await expect(page.locator(".chat-entry-user")).toHaveCount(1);

  await page.reload();

  await expect(page.locator(".chat-entry-user")).toHaveCount(0);
  await expect(page.locator(".chat-entry")).toHaveCount(1);
});

test("reading earlier messages is not interrupted by a new answer", async ({ page }) => {
  let release: (() => void) | undefined;
  let requestCount = 0;
  await page.route("**/api/chat", async (route) => {
    requestCount += 1;
    if (requestCount === 4) await new Promise<void>((resolve) => { release = resolve; });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({
      message: `Answer ${requestCount}. ${"Documented experience and contributions. ".repeat(18)}`,
      blocks: [], suggestions: [], source: "openrouter",
    }) });
  });
  await page.goto("/");
  const composer = page.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
  for (let turn = 0; turn < 3; turn += 1) {
    await composer.fill(`Question ${turn}`);
    await submitDraft(page);
    await expect(page.getByRole("status")).toHaveCount(0);
  }
  await composer.fill("Final question");
  await submitDraft(page);
  await expect.poll(() => Boolean(release)).toBe(true);
  const messages = page.locator(".chat-messages");
  await messages.dispatchEvent("wheel", { deltaY: -2_000 });
  await messages.evaluate((element) => { element.scrollTop = 0; });
  await expect.poll(() => messages.evaluate((element) => element.scrollTop)).toBe(0);
  release?.();
  await expect(page.getByRole("button", { name: portfolio.copy.chat.newAnswer })).toBeVisible();
  expect(await messages.evaluate((element) => element.scrollTop)).toBe(0);
  await page.getByRole("button", { name: portfolio.copy.chat.newAnswer }).click();
  await expect(page.getByText(/^Answer 4\./)).toBeInViewport();
});
