import { expect, test } from "@playwright/test";

test("the portfolio guide renders grounded project cards", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "I build reliable AI-assisted systems." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open portfolio guide" }).click();
  await page
    .getByRole("button", { name: "Show me the strongest AI systems work" })
    .click();

  const cards = page.locator(".chat-project-card");
  await expect(cards.first().getByRole("heading", { name: "Decksmith" })).toBeVisible();
  await expect(cards.first()).toContainText("Bounded AI");
});

test("an admin can save a private draft and explicitly publish it", async ({
  context,
  page: admin,
}) => {
  const publicPage = await context.newPage();
  const updatedHeadline = "I build trustworthy, production-ready AI systems.";

  await admin.goto("/admin/login");
  await admin.getByLabel("Admin password").fill("e2e-admin-password");
  await admin.getByRole("button", { name: "Open workspace" }).click();
  await expect(admin).toHaveURL("/admin");
  await expect(admin.getByRole("heading", { name: "Profile and links" })).toBeVisible();

  await admin.getByLabel("Headline").fill(updatedHeadline);
  await admin.getByRole("button", { name: "Save draft" }).click();
  await expect(admin.getByText("Draft saved.")).toBeVisible();

  await publicPage.goto("/");
  await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText(
    "I build reliable AI-assisted systems.",
  );

  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(admin.getByText("Portfolio published.")).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText(
    updatedHeadline,
  );

  await publicPage.close();
});
