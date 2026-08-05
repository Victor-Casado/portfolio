import { expect, test } from "@playwright/test";

test("the portfolio guide renders grounded project cards", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Victor Casado" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
  const heroQuestion = page.getByPlaceholder("Ask about projects, AI systems, or role fit…");
  await heroQuestion.fill("Give me a concise tour of Victor's strongest published work.");
  await heroQuestion.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Portfolio guide" });
  await expect(dialog.getByText("Give me a concise tour of Victor's strongest published work.", { exact: true })).toBeVisible();
  const cards = page.locator(".chat-project-card");
  await expect(cards.first().getByRole("heading", { name: "Decksmith" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close portfolio guide" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Portfolio guide" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Open portfolio guide" })).toBeFocused();
  await page.getByRole("button", { name: "Open portfolio guide" }).click();
  await expect(cards.first()).toContainText("Bounded AI");
  await page
    .getByRole("dialog", { name: "Portfolio guide" })
    .getByRole("button", { name: "Compare these projects" })
    .last()
    .click();
  await expect(page.locator(".chat-comparison")).toBeVisible();

  await page
    .getByRole("dialog", { name: "Portfolio guide" })
    .getByRole("button", { name: "Is Victor a fit for an AI engineering internship?" })
    .click();
  const roleFitForm = page.locator(".role-fit-form");
  await expect(roleFitForm).toBeVisible();
  await roleFitForm.getByLabel("Role").selectOption("Software engineering intern");
  await roleFitForm.getByLabel("Priority").selectOption("production product work");
  await roleFitForm.getByRole("button", { name: "Assess role fit" }).click();
  await expect(page.locator(".chat-project-card").last()).toBeVisible();
});

test("a selected project opens as a complete case study", async ({ page }) => {
  await page.goto("/work/decksmith");

  await expect(page.getByRole("heading", { level: 1, name: "Decksmith" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needed to be true" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Engineering outcomes" })).toBeVisible();
});

test("an admin can save a private draft and explicitly publish it", async ({
  context,
  page: admin,
}) => {
  const publicPage = await context.newPage();
  const updatedHeadline = "I build trustworthy, production-ready AI systems.";
  const updatedProjectTitle = "Decksmith AI";
  const resumeUrl = "https://example.com/victor-casado-resume.pdf";

  await admin.goto("/admin");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  await admin.getByLabel("Admin password").fill("incorrect-password");
  await admin.getByRole("button", { name: "Open workspace" }).click();
  await expect(admin.getByRole("alert")).toHaveText("That password was not accepted.");
  await admin.getByLabel("Admin password").fill("portfolio-test-password");
  await admin.getByRole("button", { name: "Open workspace" }).click();
  await expect(admin).toHaveURL("/admin");
  await expect(admin.getByRole("heading", { name: "Profile and links" })).toBeVisible();

  await admin.getByLabel("Headline").fill(updatedHeadline);
  await admin.getByLabel("Résumé URL").fill(resumeUrl);
  await admin.getByRole("button", { name: "projects", exact: true }).click();
  await admin.getByLabel("Title").fill(updatedProjectTitle);
  await admin.getByRole("button", { name: "Save draft" }).click();
  await expect(admin.getByText("Draft saved.")).toBeVisible();

  const preview = await context.newPage();
  await preview.goto("/admin/preview");
  await expect(preview.getByRole("heading", { level: 1 })).toHaveText(updatedHeadline);
  await preview.close();

  await publicPage.goto("/");
  await expect(
    publicPage.getByText("I build reliable AI-assisted systems.", { exact: true }),
  ).toBeVisible();
  await expect(publicPage.getByText("Decksmith", { exact: true })).toBeVisible();
  await expect(publicPage.getByRole("link", { name: "Résumé" })).toHaveCount(0);

  await admin.getByRole("button", { name: "profile", exact: true }).click();
  admin.once("dialog", (dialog) => void dialog.accept());
  await admin.getByRole("button", { name: "Discard draft and restore published content" }).click();
  await expect(admin.getByLabel("Headline")).toHaveValue(
    "I build reliable AI-assisted systems.",
  );
  await admin.getByLabel("Headline").fill(updatedHeadline);
  await admin.getByLabel("Résumé URL").fill(resumeUrl);
  await admin.getByRole("button", { name: "projects", exact: true }).click();
  await admin.getByLabel("Title").fill(updatedProjectTitle);

  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(admin.getByText("Portfolio published.")).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByText(updatedHeadline, { exact: true })).toBeVisible();
  await expect(publicPage.getByText(updatedProjectTitle, { exact: true })).toBeVisible();
  await expect(publicPage.getByRole("link", { name: "Résumé" })).toHaveAttribute("href", resumeUrl);

  await publicPage.getByRole("button", { name: "Open portfolio guide" }).click();
  await publicPage
    .getByRole("dialog", { name: "Portfolio guide" })
    .getByRole("button", { name: "Show me the strongest AI systems work" })
    .click();
  await expect(
    publicPage.locator(".chat-project-card").getByRole("heading", { name: updatedProjectTitle }),
  ).toBeVisible();

  await admin.getByRole("button", { name: "profile", exact: true }).click();
  await admin.getByLabel("Headline").fill("I build reliable AI-assisted systems.");
  await admin.getByLabel("Résumé URL").fill("");
  await admin.getByRole("button", { name: "projects", exact: true }).click();
  await admin.getByLabel("Title").fill("Decksmith");
  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(admin.getByText("Portfolio published.")).toBeVisible();

  await publicPage.close();
  await admin.getByRole("button", { name: "Sign out" }).focus();
  await admin.keyboard.press("Enter");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  await admin.goto("/admin/preview");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  const unauthorized = await admin.request.post("/api/admin/content", {
    data: { action: "restore" },
  });
  expect(unauthorized.status()).toBe(401);
});
