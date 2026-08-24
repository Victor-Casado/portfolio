import { expect, test } from "@playwright/test";
import portfolioFile from "../content/portfolio.json" with { type: "json" };
import {
  isCompletePortfolio,
  PortfolioSourceSchema,
} from "../lib/portfolio/schema";

const portfolio = PortfolioSourceSchema.parse(portfolioFile);

test("the public site reflects the checked-in repository content", async ({
  page,
}) => {
  await page.goto("/");
  const copy = portfolio.copy;

  if (isCompletePortfolio(portfolio)) {
    await expect(
      page.getByRole("heading", { level: 1, name: portfolio.copy.home.title }),
    ).toBeVisible();
    const chat = page.getByRole("region", {
      name: portfolio.copy.chat.title,
    });
    await expect(chat.getByText(portfolio.copy.chat.status)).toBeVisible();
    await expect(chat.locator(".chat-project-card")).toHaveCount(2);
    await expect(page).toHaveTitle(portfolio.copy.metadata.title);
    await expect(page.locator("body")).not.toContainText(/\bportfolio\b/i);
    await expect(page.getByRole("banner")).toHaveCount(0);
    await expect(page.locator("footer")).toHaveCount(0);
    if (portfolio.profile.linkedinUrl) {
      await expect(page.getByRole("region", { name: portfolio.copy.home.socialLinksLabel }).getByRole("link", { name: portfolio.copy.home.linkedinLabel })).toBeVisible();
    }
    await chat
      .getByRole("textbox", { name: portfolio.copy.chat.inputLabel })
      .fill(`Show the ${portfolio.projects[0].title} project`);
    await chat.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
    await expect(page.locator(".chat-project-card").first()).toBeVisible();
  } else {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy.states.unpublished.title,
      }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: /portfolio/i })).toHaveCount(0);

    const chat = await page.request.post("/api/chat", {
      data: { message: "Show portfolio projects", history: [] },
    });
    expect(chat.status()).toBe(503);
    await expect(chat.json()).resolves.toEqual({
      error: copy.api.incompleteContent,
    });
  }
});

test("the conversation survives a case-study popup", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.goto("/");
  const chat = page.getByRole("region", {
    name: portfolio.copy.chat.title,
  });
  const question = `Tell me about ${portfolio.projects[0].title}`;
  await chat.getByRole("textbox", { name: portfolio.copy.chat.inputLabel }).fill(question);
  await chat.getByRole("button", { name: portfolio.copy.chat.sendLabel }).click();
  await expect(chat.getByText(question, { exact: true })).toBeVisible();

  await chat.getByRole("button", { name: `${portfolio.copy.chat.openCaseStudyLabel}: ${portfolio.projects[0].title}` }).first().click();
  const dialog = page.getByRole("dialog", { name: portfolio.projects[0].title });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 1, name: portfolio.projects[0].title })).toBeVisible();
  await dialog.getByRole("button", { name: portfolio.copy.caseStudy.closeLabel }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("region", {
      name: portfolio.copy.chat.title,
    }).getByText(question, { exact: true }),
  ).toBeVisible();
});

test("every documented case-study route opens", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  for (const project of portfolio.projects) {
    const response = await page.goto(`/work/${project.slug}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
    await expect(page.getByRole("banner")).toHaveCount(0);
  }
});

test("the full visible project-card surface opens its case-study popup", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  const starterProjects = portfolio.projects.filter((project) => project.featured).slice(0, 2);
  for (const project of starterProjects) {
    await page.goto("/");
    const chat = page.getByRole("region", { name: portfolio.copy.chat.title });
    const card = chat.locator(".chat-project-card").filter({ hasText: project.title });
    await card.click({ position: { x: 18, y: 18 } });
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("dialog", { name: project.title })).toBeVisible();
    await page.getByRole("button", { name: portfolio.copy.caseStudy.closeLabel }).click();
  }
});

test("an agent-selected project detail opens its popup", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  const project = portfolio.projects.filter((item) => item.featured)[0] ?? portfolio.projects[0];
  const generatedQuestions = [
    `How was ${project.title} built?`,
    `What should I compare with ${project.title}?`,
  ];
  await page.route("**/api/chat", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: `Relevant project: ${project.title}.`,
        blocks: [{ type: "projectDetail", project }],
        suggestions: generatedQuestions,
        source: "openrouter",
      }),
    });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: portfolio.copy.chat.title });
  const card = chat.locator(".chat-project-card").filter({ hasText: project.title });
  await card.getByRole("button", { name: portfolio.copy.chat.askAboutLabel }).click();

  const dialog = page.getByRole("dialog", { name: project.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: portfolio.copy.caseStudy.closeLabel }).click();
  await expect(dialog).toHaveCount(0);
  for (const question of generatedQuestions) {
    await expect(chat.getByRole("button", { name: question }).last()).toBeVisible();
  }
});

test("chat scrolling hands off to the page at its boundary", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Wheel scroll chaining is covered in the desktop browser");
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.goto("/");
  const messages = page.locator(".chat-messages");
  await messages.hover();
  await messages.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const pageScrollBefore = await page.evaluate(() => window.scrollY);

  await page.mouse.wheel(0, 120);

  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(pageScrollBefore);
});

test("the site does not publish a favicon", async ({ page }) => {
  const response = await page.request.get("/favicon.ico");
  expect(response.status()).toBe(404);
});

test("the admin surface has been removed", async ({ page }) => {
  const response = await page.goto("/admin");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Page not found." }),
  ).toBeVisible();
  await expect(page.getByLabel("Admin password")).toHaveCount(0);

  const removedApi = await page.request.post("/api/admin/content", {
    data: { action: "restore" },
  });
  expect(removedApi.status()).toBe(404);
});
