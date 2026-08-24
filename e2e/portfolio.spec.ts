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
  const experience = portfolio.experience;

  if (isCompletePortfolio(portfolio)) {
    await expect(
      page.getByRole("heading", { level: 1, name: portfolio.experience.home.title }),
    ).toBeVisible();
    const chat = page.getByRole("region", {
      name: portfolio.experience.chat.title,
    });
    await expect(chat.getByText(portfolio.experience.chat.status)).toBeVisible();
    await expect(chat.locator(".chat-project-card")).toHaveCount(2);
    await expect(page).toHaveTitle(portfolio.experience.metadata.title);
    await expect(page.locator("body")).not.toContainText(/\bportfolio\b/i);
    await expect(page.locator("footer")).toHaveCount(0);
    if (portfolio.profile.linkedinUrl) {
      await expect(page.getByRole("region", { name: portfolio.experience.home.socialLinksLabel }).getByRole("link", { name: portfolio.experience.home.linkedinLabel })).toBeVisible();
    }
    await chat
      .getByRole("textbox", { name: portfolio.experience.chat.inputLabel })
      .fill(`Show the ${portfolio.projects[0].title} project`);
    await chat.getByRole("button", { name: portfolio.experience.chat.sendLabel }).click();
    await expect(page.locator(".chat-project-card").first()).toBeVisible();
  } else {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: experience.states.unpublished.title,
      }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: /portfolio/i })).toHaveCount(0);

    const chat = await page.request.post("/api/chat", {
      data: { message: "Show portfolio projects", history: [] },
    });
    expect(chat.status()).toBe(503);
    await expect(chat.json()).resolves.toEqual({
      error: experience.api.incompleteContent,
    });
  }
});

test("the conversation survives a case-study visit", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.goto("/");
  const chat = page.getByRole("region", {
    name: portfolio.experience.chat.title,
  });
  const question = `Tell me about ${portfolio.projects[0].title}`;
  await chat.getByRole("textbox", { name: portfolio.experience.chat.inputLabel }).fill(question);
  await chat.getByRole("button", { name: portfolio.experience.chat.sendLabel }).click();
  await expect(chat.getByText(question, { exact: true })).toBeVisible();

  await chat.getByRole("link", { name: `${portfolio.experience.chat.openCaseStudyLabel}: ${portfolio.projects[0].title}` }).first().click();
  await expect(page).toHaveURL(new RegExp(`/work/${portfolio.projects[0].slug}$`));
  await page.getByRole("link", { name: portfolio.experience.caseStudy.backLabel }).click();

  await expect(page).toHaveURL(/\/#portfolio-chat$/);
  await expect(
    page.getByRole("region", {
      name: portfolio.experience.chat.title,
    }).getByText(question, { exact: true }),
  ).toBeVisible();
});

test("chat scrolling hands off to the page at its boundary", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Wheel scroll chaining is covered in the desktop browser");
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.goto("/");
  const messages = page.locator(".chat-messages");
  await messages.hover();
  await messages.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const pageScrollBefore = await page.evaluate(() => window.scrollY);

  for (let index = 0; index < 5; index += 1) {
    await page.mouse.wheel(0, 20);
  }

  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(pageScrollBefore + 50);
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
