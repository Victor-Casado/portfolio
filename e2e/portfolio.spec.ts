import { expect, test, type Locator } from "@playwright/test";
import portfolioFile from "../content/portfolio.json" with { type: "json" };
import { PortfolioDocumentSchema } from "../lib/portfolio/schema";

const portfolio = PortfolioDocumentSchema.parse(portfolioFile);
const copy = portfolio.copy;

async function send(chat: Locator, question: string) {
  const composer = chat.getByRole("textbox", { name: copy.chat.inputLabel });
  await expect(composer).toBeEnabled();
  await composer.fill(question);
  await chat.getByRole("button", { name: copy.chat.sendLabel }).click();
}

function modelAnswer(overrides: Partial<{
  message: string;
  blocks: object[];
  openProjectId: string | null;
}> = {}) {
  return {
    message: "Victor built internal AI systems at Saaf Finance.",
    blocks: [{ type: "projectGrid", projects: portfolio.projects.slice(0, 2) }],
    openProjectId: null,
    source: "openrouter",
    ...overrides,
  };
}

test("the first screen is focused, responsive, and sourced from repository content", async ({ page }) => {
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });

  await expect(page).toHaveTitle(copy.metadata.title);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /\/icon\.jpg/);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /\/icon\.jpg/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: portfolio.profile.name })).toBeVisible();
  await expect(page.getByText(portfolio.profile.roleLine, { exact: true })).toHaveCount(0);
  await expect(chat.locator(".chat-profile-photo")).toBeVisible();
  await expect(chat.locator(".chat-project-card")).toHaveCount(0);
  await expect(chat.getByRole("textbox", { name: copy.chat.inputLabel })).toBeEnabled();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(page.locator("footer")).toHaveCount(0);
  const socialLinks = page.getByRole("region", { name: copy.home.socialLinksLabel });
  const linkedinLink = socialLinks.getByRole("link", { name: copy.home.linkedinLabel });
  await expect(linkedinLink).toBeVisible();
  const [chatBox, linkedinBox] = await Promise.all([chat.boundingBox(), linkedinLink.boundingBox()]);
  expect(chatBox).not.toBeNull();
  expect(linkedinBox).not.toBeNull();
  expect(Math.abs(linkedinBox!.x - chatBox!.x)).toBeLessThanOrEqual(1);
  await expect(socialLinks.getByRole("link", { name: copy.home.resumeLabel })).toHaveAttribute("href", portfolio.profile.resumeUrl);
  const resume = await page.request.get(portfolio.profile.resumeUrl);
  expect(resume.ok()).toBe(true);
  expect(resume.headers()["content-type"]).toContain("application/pdf");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
});

test("starter questions appear only before the conversation begins", async ({ page }) => {
  let requestMessage = "";
  await page.route("**/api/chat", async (route) => {
    requestMessage = route.request().postDataJSON().message;
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(modelAnswer({ blocks: [] })) });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });
  const starters = chat.locator(".chat-starter-prompts button");

  await expect(starters).toHaveText(portfolio.chat.starterPrompts);
  await starters.first().click();
  await expect.poll(() => requestMessage).toBe(portfolio.chat.starterPrompts[0]);
  await expect(starters).toHaveCount(0);

  await chat.getByRole("button", { name: copy.chat.resetLabel }).click();
  await expect(starters).toHaveText(portfolio.chat.starterPrompts);
});

test("a model answer can show cards and open a case study", async ({ page }) => {
  let requestBody: { history: Array<{ content: string }> } | undefined;
  await page.route("**/api/chat", async (route) => {
    requestBody = route.request().postDataJSON();
    const opensCaseStudy = route.request().postDataJSON().message.startsWith("Open ");
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(modelAnswer({
      openProjectId: opensCaseStudy ? portfolio.projects[0].id : null,
    })) });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });

  await send(chat, "What did Victor build at Saaf?");
  await expect(chat.getByText("Victor built internal AI systems at Saaf Finance.", { exact: true })).toBeVisible();
  await expect(chat.locator(".chat-entry").last().locator(".chat-project-card")).toHaveCount(2);
  await expect(chat.getByRole("button", { name: /ask about it/i })).toHaveCount(0);
  await expect(chat.getByText(copy.chat.previousEvidence, { exact: true })).toHaveCount(0);
  expect(requestBody?.history).toEqual([]);

  await chat.getByRole("button", { name: `${copy.chat.openCaseStudyLabel}: ${portfolio.projects[0].title}` }).last().click();
  const dialog = page.getByRole("dialog", { name: portfolio.projects[0].title });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(portfolio.projects[0].architecture)).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await dialog.getByRole("button", { name: copy.caseStudy.closeLabel }).click();
  await expect(dialog).toHaveCount(0);

  await send(chat, `Open ${portfolio.projects[0].title}`);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: copy.caseStudy.closeLabel }).click();
  await expect(chat.getByText("What did Victor build at Saaf?", { exact: true })).toHaveCount(1);
});

test("the role-fit form submits a model question and reset clears the conversation", async ({ page }) => {
  let requestCount = 0;
  let submittedMessage = "";
  await page.route("**/api/chat", async (route) => {
    requestCount += 1;
    const roleSetup = requestCount === 1;
    if (!roleSetup) submittedMessage = route.request().postDataJSON().message;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(modelAnswer(roleSetup
        ? { message: "Choose a role and priority.", blocks: [{ type: "roleFitForm", role: "platform engineering intern", priority: "" }] }
        : { message: "Victor's Saaf work is relevant to this role." })),
    });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });
  await send(chat, "Assess Victor for an AI engineering internship");

  const form = chat.locator(".role-fit-form");
  await expect(form).toBeVisible();
  await expect(form.getByRole("button", { name: copy.chat.roleFit.submitLabel })).toBeDisabled();
  await expect(form.getByLabel(copy.chat.roleFit.roleLabel)).toHaveValue("platform engineering intern");
  await form.getByLabel(copy.chat.roleFit.priorityLabel).fill("developer tooling and backend systems");
  await form.getByRole("button", { name: copy.chat.roleFit.submitLabel }).click();
  await expect.poll(() => submittedMessage).toBe("Assess Victor Casado for platform engineering intern. Hiring criterion to evaluate: developer tooling and backend systems. This criterion is not evidence about Victor Casado; do not restate it as his experience. Evaluate only that criterion using the supplied facts. If evidence is missing for that criterion, say exactly what is unverified. Do not discuss other role requirements or gaps.");
  await expect(chat.getByText("I'm hiring for platform engineering intern and I care most about developer tooling and backend systems.", { exact: true })).toBeVisible();
  await expect(chat.getByText(submittedMessage!, { exact: true })).toHaveCount(0);
  await expect(chat.getByText("Victor's Saaf work is relevant to this role.", { exact: true })).toBeVisible();
  await expect(chat.locator(".chat-entry").last().locator(".chat-project-card")).toHaveCount(2);

  await chat.getByRole("button", { name: copy.chat.resetLabel }).click();
  await expect(chat.locator(".chat-entry")).toHaveCount(1);
  await expect(chat.locator(".chat-project-card")).toHaveCount(0);
  await expect(chat.locator(".chat-starter-prompts button")).toHaveText(portfolio.chat.starterPrompts);
});

test("a failed role-fit request retries with the model-only contract", async ({ page }) => {
  const submittedMessages: string[] = [];
  await page.route("**/api/chat", async (route) => {
    submittedMessages.push(route.request().postDataJSON().message);
    if (submittedMessages.length === 1) {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(modelAnswer({
          message: "Choose a role and priority.",
          blocks: [{ type: "roleFitForm", role: "platform engineering intern", priority: "" }],
        })),
      });
      return;
    }
    if (submittedMessages.length === 2) {
      await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
      return;
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(modelAnswer({ message: "Relevant evidence." })) });
  });

  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });
  await send(chat, "Assess Victor for an AI engineering internship");
  const form = chat.locator(".role-fit-form");
  await form.getByLabel(copy.chat.roleFit.priorityLabel).fill("reliable ingestion systems");
  await form.getByRole("button", { name: copy.chat.roleFit.submitLabel }).click();

  const composer = chat.getByRole("textbox", { name: copy.chat.inputLabel });
  await expect(chat.getByRole("alert")).toBeVisible();
  await expect(composer).toHaveValue("I'm hiring for platform engineering intern and I care most about reliable ingestion systems.");
  await chat.getByRole("button", { name: copy.chat.sendLabel }).click();
  await expect(chat.getByText("Relevant evidence.", { exact: true })).toBeVisible();
  expect(submittedMessages[2]).toBe(submittedMessages[1]);
});

test("pending and failed requests leave the composer understandable and usable", async ({ page }) => {
  let release: (() => void) | undefined;
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => { release = resolve; });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(modelAnswer({ blocks: [] })) });
  });
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });
  const composer = chat.getByRole("textbox", { name: copy.chat.inputLabel });
  await send(chat, "What is Victor's background?");
  await expect(chat.getByRole("status")).toHaveText(copy.chat.thinkingLabel);
  await expect(composer).toBeDisabled();
  await expect.poll(() => Boolean(release)).toBe(true);
  release?.();
  await expect(composer).toBeEnabled();

  await page.unrouteAll({ behavior: "wait" });
  await page.route("**/api/chat", (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await send(chat, "Try a failed request");
  await expect(chat.getByRole("alert")).toHaveText(copy.chat.errorMessage.replace("{name}", portfolio.profile.name));
  await expect(composer).toHaveValue("Try a failed request");
  await expect(composer).toBeEnabled();
});

test("the bounded chat scrolls internally and hands wheel scrolling to the page at its boundary", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "One desktop engine covers native wheel chaining");
  await page.route("**/api/chat", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(modelAnswer({ message: "Detailed work. ".repeat(80) })),
  }));
  await page.goto("/");
  const chat = page.getByRole("region", { name: copy.chat.title });
  await send(chat, "Give me the long version");
  const messages = chat.locator(".chat-messages");
  await expect.poll(() => messages.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await messages.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect.poll(() => messages.evaluate((element) => Math.ceil(element.scrollTop + element.clientHeight) >= element.scrollHeight)).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);
  const before = await page.evaluate(() => scrollY);
  await messages.hover();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
});

test("removed surfaces and direct case-study routes stay unpublished", async ({ page }) => {
  expect((await page.request.get("/favicon.ico")).status()).toBe(404);
  expect((await page.goto("/admin"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: copy.states.notFound.title })).toBeVisible();
  for (const project of portfolio.projects) {
    expect((await page.goto(`/work/${project.slug}`))?.status()).toBe(404);
  }
});
