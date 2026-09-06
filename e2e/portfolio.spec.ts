import { expect, test, type Locator, type Page } from "@playwright/test";
import portfolioFile from "../content/portfolio.json" with { type: "json" };
import {
  isCompletePortfolio,
  PortfolioSourceSchema,
} from "../lib/portfolio/schema";

const portfolio = PortfolioSourceSchema.parse(portfolioFile);

async function submitDraft(chat: Locator) {
  const send = chat.getByRole("button", { name: portfolio.copy.chat.sendLabel });
  await expect(send).toBeEnabled();
  await send.click();
}

async function swipeVertically(
  page: Page,
  target: Locator,
  distance: number,
) {
  const box = await target.boundingBox();
  if (!box) throw new Error("Swipe target is not visible");

  const session = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const steps = 6;

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y: startY }],
  });
  for (let step = 1; step <= steps; step += 1) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: startY + (distance * step) / steps }],
    });
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await session.detach();
}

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
    await page.route("**/api/chat", (route) => route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: portfolio.projects[0].summary,
        blocks: [{ type: "projectDetail", project: portfolio.projects[0] }],
        suggestions: portfolio.chat.prompts.slice(0, 2),
        source: "openrouter",
      }),
    }));
    await chat
      .getByRole("textbox", { name: portfolio.copy.chat.inputLabel })
      .fill(`Show the ${portfolio.projects[0].title} project`);
    await submitDraft(chat);
    await expect(chat.locator(".chat-entry").last().locator(".chat-project-card").first()).toBeVisible();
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

  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      message: portfolio.projects[0].summary,
      blocks: [{ type: "projectDetail", project: portfolio.projects[0] }],
      suggestions: portfolio.chat.prompts.slice(0, 2),
      source: "openrouter",
    }),
  }));
  await page.goto("/");
  const chat = page.getByRole("region", {
    name: portfolio.copy.chat.title,
  });
  const question = `Tell me about ${portfolio.projects[0].title}`;
  await chat.getByRole("textbox", { name: portfolio.copy.chat.inputLabel }).fill(question);
  await submitDraft(chat);
  await expect(chat.getByText(question, { exact: true })).toBeVisible();

  await chat.getByRole("button", { name: `${portfolio.copy.chat.openFullCaseStudyLabel}: ${portfolio.projects[0].title}` }).last().click();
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
  ).toHaveCount(1);
});

test("the chat explains pending work and restores the composer", async ({
  page,
}) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  let releaseResponse: (() => void) | undefined;
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: portfolio.profile.intro,
        blocks: [{ type: "profileSummary", profile: portfolio.profile }],
        suggestions: portfolio.chat.prompts.slice(0, 2),
        source: "openrouter",
      }),
    });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: portfolio.copy.chat.title });
  const composer = chat.getByRole("textbox", {
    name: portfolio.copy.chat.inputLabel,
  });
  await expect(chat.getByText(portfolio.copy.chat.dataDisclosure)).toBeVisible();
  await composer.fill("What is Victor's background?");
  await submitDraft(chat);

  await expect(chat.getByRole("status")).toHaveText(
    portfolio.copy.chat.thinkingLabel,
  );
  await expect(composer).toBeDisabled();
  await expect.poll(() => Boolean(releaseResponse)).toBe(true);
  releaseResponse?.();

  await expect(chat.getByRole("status")).toHaveCount(0);
  await expect(composer).toBeEnabled();
  await expect(chat.locator(".chat-profile-card")).toBeVisible();

  await page.unrouteAll({ behavior: "wait" });
  await page.route("**/api/chat", (route) => route.abort("failed"));
  await composer.fill("Try a failed request");
  await submitDraft(chat);

  const errorMessage = portfolio.copy.chat.errorMessage.replace(
    "{name}",
    portfolio.profile.name,
  );
  await expect(chat.getByText(errorMessage, { exact: true })).toBeVisible();
  await expect(composer).toBeEnabled();
});

test("case studies are not published as direct routes", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  for (const project of portfolio.projects) {
    const response = await page.goto(`/work/${project.slug}`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: portfolio.copy.states.notFound.title })).toBeVisible();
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
  await chat.getByRole("textbox", { name: portfolio.copy.chat.inputLabel }).fill(`Open the ${project.title} case study`);
  await submitDraft(chat);

  const dialog = page.getByRole("dialog", { name: project.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: portfolio.copy.caseStudy.closeLabel }).click();
  await expect(dialog).toHaveCount(0);
  for (const question of generatedQuestions) {
    await expect(chat.getByRole("button", { name: question }).last()).toBeVisible();
  }
});

test("the chat supports comparisons, role fit, profile, contact, and reset", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.route("**/api/chat", async (route) => {
    const { message } = route.request().postDataJSON() as { message: string };
    let blocks: object[];
    if (message === portfolio.chat.prompts[2]) {
      blocks = [{ type: "projectComparison", projects: portfolio.projects.slice(0, 2) }];
    } else if (message === portfolio.chat.prompts[3]) {
      blocks = [{ type: "roleFitForm" }];
    } else if (message.startsWith("Assess ")) {
      blocks = [{
        type: "roleAssessment",
        role: portfolio.copy.chat.roleFit.roles[0],
        priority: portfolio.copy.chat.roleFit.priorities[1],
        projects: portfolio.projects.slice(0, 2),
      }];
    } else if (message.includes("background")) {
      blocks = [{ type: "profileSummary", profile: portfolio.profile }];
    } else {
      blocks = [{ type: "contactActions", profile: portfolio.profile }];
    }
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ message: "Verified response.", blocks, suggestions: [], source: "openrouter" }),
    });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: portfolio.copy.chat.title });

  await chat.getByRole("button", { name: portfolio.chat.prompts[2] }).click();
  await expect(chat.locator(".chat-comparison > button")).toHaveCount(2);
  await expect(chat.locator(".chat-comparison")).toContainText(portfolio.projects[0].summary);
  await expect(chat.locator(".chat-comparison")).toContainText(portfolio.projects[0].outcomes[0]);

  await chat.getByRole("button", { name: portfolio.copy.chat.resetLabel }).click();
  await chat.getByRole("button", { name: portfolio.chat.prompts[3] }).click();
  const roleFit = chat.locator(".role-fit-form");
  await expect(roleFit).toBeVisible();
  await roleFit.getByLabel(portfolio.copy.chat.roleFit.priorityLabel).selectOption({ label: portfolio.copy.chat.roleFit.priorities[1] });
  await roleFit.getByRole("button", { name: portfolio.copy.chat.roleFit.submitLabel }).click();
  await expect(chat.getByText(new RegExp(portfolio.copy.chat.roleFit.priorities[1], "i")).last()).toBeVisible();
  await expect(chat.locator(".role-assessment")).toContainText(portfolio.copy.chat.roleFit.limitationsBody);
  await expect(chat.locator(".role-assessment-evidence button")).toHaveCount(2);
  await expect(chat.locator(".chat-entry-assistant")).toHaveCount(3);

  const composer = chat.getByRole("textbox", { name: portfolio.copy.chat.inputLabel });
  await composer.fill("What is Victor's UMD background and availability?");
  await submitDraft(chat);
  await expect(chat.locator(".chat-entry-assistant")).toHaveCount(4);
  await expect(chat.locator(".chat-profile-card")).toContainText(portfolio.profile.availability);

  await composer.fill("How can I contact Victor?");
  await submitDraft(chat);
  await expect(chat.locator(".chat-entry-assistant")).toHaveCount(5);
  const contactActions = chat.locator(".chat-contact-actions");
  if (portfolio.profile.linkedinUrl) await expect(contactActions.getByRole("link", { name: portfolio.copy.chat.contact.linkedinLabel })).toBeVisible();
  if (portfolio.profile.githubUrl) await expect(contactActions.getByRole("link", { name: portfolio.copy.chat.contact.githubLabel })).toBeVisible();

  await chat.getByRole("button", { name: portfolio.copy.chat.resetLabel }).click();
  await expect(chat.locator(".chat-project-card")).toHaveCount(2);
  await expect(chat.getByRole("button", { name: portfolio.copy.chat.resetLabel })).toHaveCount(0);
});

test("the case-study action returns a comparison to chat", async ({ page }) => {
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  const project = portfolio.projects.find((item) => item.featured) ?? portfolio.projects[0];
  await page.route("**/api/chat", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        message: `${portfolio.projects[0].summary} ${portfolio.projects[1].summary}`,
        blocks: [{ type: "projectComparison", projects: portfolio.projects.slice(0, 2) }],
        suggestions: portfolio.chat.prompts.slice(0, 2),
        source: "openrouter",
      }),
    });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: portfolio.copy.chat.title });
  await chat.getByRole("button", { name: `${portfolio.copy.chat.openCaseStudyLabel}: ${project.title}` }).click();

  const dialog = page.getByRole("dialog", { name: project.title });
  await dialog.getByRole("button", { name: portfolio.copy.caseStudy.ctaAction }).click();
  await expect(dialog).toHaveCount(0);
  await expect(chat.getByText(`Compare ${project.title} with another case study`, { exact: true })).toBeVisible();
  await expect(chat.locator(".chat-entry-assistant")).toHaveCount(2);
  await expect(chat.locator(".chat-comparison")).toBeVisible();
});

test("desktop wheel scrolling hands off at both chat boundaries", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Wheel scroll chaining is covered in the desktop browser");
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.goto("/");
  const messages = page.locator(".chat-messages");
  await messages.hover();
  await messages.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const pageScrollBefore = await page.evaluate(() => window.scrollY);

  await page.mouse.wheel(0, 120);

  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(pageScrollBefore);

  await messages.evaluate((element) => { element.scrollTop = 0; });
  const pageScrollBeforeTopHandoff = await page.evaluate(() => window.scrollY);

  await page.mouse.wheel(0, -120);

  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeLessThan(pageScrollBeforeTopHandoff);
});

test("mobile touch scrolling stays in chat until handing off at both boundaries", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "Touch handoff is covered in the mobile browser");
  test.skip(!isCompletePortfolio(portfolio), "Portfolio content is incomplete");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ message: "Compare the documented systems.", blocks: [{ type: "projectComparison", projects: portfolio.projects.slice(0, 2) }], suggestions: [], source: "openrouter" }),
  }));
  await page.goto("/");
  await page.getByRole("button", { name: portfolio.chat.prompts[2], exact: true }).click();
  await expect(page.locator(".chat-comparison")).toBeVisible();
  const messages = page.locator(".chat-messages");
  await messages.scrollIntoViewIfNeeded();

  await messages.evaluate((element) => { element.scrollTop = 0; });
  const pageScrollBeforeInnerGesture = await page.evaluate(() => window.scrollY);
  await swipeVertically(page, messages, -120);
  await expect.poll(async () => messages.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScrollBeforeInnerGesture);

  await messages.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const pageScrollBeforeBottomHandoff = await page.evaluate(() => window.scrollY);
  await swipeVertically(page, messages, -120);
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(pageScrollBeforeBottomHandoff);

  await messages.evaluate((element) => { element.scrollTop = 0; });
  await page.evaluate(() => window.scrollBy(0, 120));
  const pageScrollBeforeTopHandoff = await page.evaluate(() => window.scrollY);
  await swipeVertically(page, messages, 120);
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeLessThan(pageScrollBeforeTopHandoff);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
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
