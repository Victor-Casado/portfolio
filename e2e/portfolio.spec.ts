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

  if (isCompletePortfolio(portfolio)) {
    await expect(
      page.getByRole("heading", { level: 1, name: portfolio.profile.name }),
    ).toBeVisible();
    const chat = page.getByRole("region", {
      name: `Ask ${portfolio.profile.name}'s portfolio`,
    });
    await expect(chat.getByText("Grounded in portfolio files")).toBeVisible();
    await chat
      .getByRole("textbox", { name: "Ask about the portfolio" })
      .fill(`Show the ${portfolio.projects[0].title} project`);
    await chat.getByRole("button", { name: "Send question" }).click();
    await expect(page.locator(".chat-project-card").first()).toBeVisible();
  } else {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Portfolio content has not been added yet.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: /portfolio/i })).toHaveCount(0);

    const chat = await page.request.post("/api/chat", {
      data: { message: "Show portfolio projects", history: [] },
    });
    expect(chat.status()).toBe(503);
    await expect(chat.json()).resolves.toEqual({
      error: "Portfolio content is incomplete",
    });
  }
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
