import { expect, test } from "@playwright/test";

test("the first-class portfolio chat renders grounded interactive cards", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Test Portfolio Owner" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Systems with evidence behind them." })).toHaveCount(0);

  const chat = page.getByRole("region", { name: "Ask Test Portfolio Owner's portfolio" });
  const initialChatBox = await chat.boundingBox();
  expect(initialChatBox).not.toBeNull();
  await chat.getByRole("button", { name: "Show me the strongest AI systems work" }).click();
  const cards = page.locator(".chat-project-card");
  const alphaCard = cards.filter({ has: page.getByRole("heading", { name: "Alpha AI System" }) });
  await expect(alphaCard).toBeVisible();
  await expect(alphaCard).toContainText("Test AI system");

  await chat.getByRole("button", { name: "Compare these projects" }).last().click();
  await expect(page.locator(".chat-comparison")).toBeVisible();
  const finalChatBox = await chat.boundingBox();
  expect(finalChatBox?.height).toBeCloseTo(initialChatBox?.height ?? 0, 0);
  const messageViewport = await page.locator(".chat-messages").evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }));
  expect(messageViewport.scrollHeight).toBeGreaterThan(messageViewport.clientHeight);
  await expect(chat.getByRole("textbox", { name: "Ask about the portfolio" })).toBeVisible();

  await chat.getByRole("button", { name: "Is the portfolio owner a fit for an AI engineering role?" }).click();
  const roleFitForm = page.locator(".role-fit-form");
  await expect(roleFitForm).toBeVisible();
  await roleFitForm.getByLabel("Role").selectOption("Software engineering intern");
  await roleFitForm.getByLabel("Priority").selectOption("production product work");
  await roleFitForm.getByRole("button", { name: "Assess role fit" }).click();
  await expect(page.locator(".chat-project-card").last()).toBeVisible();
});

test("a selected project opens as a complete case study", async ({ page }) => {
  await page.goto("/work/alpha-ai-system");

  await expect(page.getByRole("heading", { level: 1, name: "Alpha AI System" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needed to be true" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Engineering outcomes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask the portfolio" })).toHaveAttribute(
    "href",
    "/#portfolio-chat",
  );
});

test("an admin can save a private draft and explicitly publish it", async ({
  context,
  page: admin,
}) => {
  const publicPage = await context.newPage();
  const updatedHeadline = "Updated test portfolio headline.";
  const updatedProjectTitle = "Alpha AI System Updated";
  const resumeUrl = "https://example.com/resume.pdf";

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
  await expect(preview.getByText(updatedHeadline, { exact: true })).toBeVisible();
  const previewChat = preview.getByRole("region", { name: "Ask Test Portfolio Owner's portfolio" });
  await expect(previewChat.getByText("Grounded in saved draft", { exact: true })).toBeVisible();
  await previewChat.getByRole("button", { name: "Show me the strongest AI systems work" }).click();
  const draftProjectCard = preview.locator(".chat-project-card").filter({
    has: preview.getByRole("heading", { name: updatedProjectTitle }),
  });
  await expect(draftProjectCard).toBeVisible();
  await expect(draftProjectCard.getByRole("link", { name: "Case study" })).toHaveAttribute(
    "href",
    "/admin/preview/work/alpha-ai-system",
  );
  await draftProjectCard.getByRole("link", { name: "Case study" }).click();
  await expect(preview).toHaveURL(/\/admin\/preview\/work\/alpha-ai-system$/);
  await expect(preview.getByText("Draft preview", { exact: true })).toBeVisible();
  await expect(preview.getByRole("link", { name: "Test Portfolio Owner, home" })).toHaveAttribute(
    "href",
    "/admin/preview",
  );
  await expect(preview.getByRole("heading", { level: 1, name: updatedProjectTitle })).toBeVisible();
  await preview.close();

  await publicPage.goto("/");
  await expect(
    publicPage.getByText("Test portfolio headline.", { exact: true }),
  ).toBeVisible();
  await expect(publicPage.getByText("Alpha AI System", { exact: true })).toHaveCount(0);
  await expect(publicPage.getByRole("link", { name: "Résumé" })).toHaveCount(0);

  await admin.getByRole("button", { name: "profile", exact: true }).click();
  admin.once("dialog", (dialog) => void dialog.accept());
  await admin.getByRole("button", { name: "Discard draft and restore published content" }).click();
  await expect(admin.getByLabel("Headline")).toHaveValue(
    "Test portfolio headline.",
  );
  await admin.getByLabel("Headline").fill(updatedHeadline);
  await admin.getByLabel("Résumé URL").fill(resumeUrl);
  await admin.getByRole("button", { name: "projects", exact: true }).click();
  await admin.getByLabel("Title").fill(updatedProjectTitle);

  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(admin.getByText("Portfolio published.")).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByText(updatedHeadline, { exact: true })).toBeVisible();
  await expect(publicPage.getByText(updatedProjectTitle, { exact: true })).toHaveCount(0);
  await expect(publicPage.getByRole("link", { name: "Résumé" })).toHaveAttribute("href", resumeUrl);

  await publicPage
    .getByRole("region", { name: "Ask Test Portfolio Owner's portfolio" })
    .getByRole("button", { name: "Show me the strongest AI systems work" })
    .click();
  await expect(
    publicPage.locator(".chat-project-card").getByRole("heading", { name: updatedProjectTitle }),
  ).toBeVisible();

  await admin.getByRole("button", { name: "profile", exact: true }).click();
  await admin.getByLabel("Headline").fill("Test portfolio headline.");
  await admin.getByLabel("Résumé URL").fill("");
  await admin.getByRole("button", { name: "projects", exact: true }).click();
  await admin.getByLabel("Title").fill("Alpha AI System");
  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(admin.getByText("Portfolio published.")).toBeVisible();

  await publicPage.close();
  await admin.getByRole("button", { name: "Sign out" }).focus();
  await admin.keyboard.press("Enter");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  await admin.goto("/admin/preview");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  await admin.goto("/admin/preview/work/alpha-ai-system");
  await expect(admin).toHaveURL(/\/admin\/login$/);
  const unauthorized = await admin.request.post("/api/admin/content", {
    data: { action: "restore" },
  });
  expect(unauthorized.status()).toBe(401);
  const unauthorizedPreviewChat = await admin.request.post("/api/admin/preview-chat", {
    data: { message: "Show me the strongest AI systems work", history: [] },
  });
  expect(unauthorizedPreviewChat.status()).toBe(401);
});
