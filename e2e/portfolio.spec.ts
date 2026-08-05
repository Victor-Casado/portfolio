import { expect, test } from "@playwright/test";

test("the public site stays neutral until repository content is supplied", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Portfolio content has not been added yet.",
    }),
  ).toBeVisible();
  await expect(page.getByText("Test Portfolio Owner")).toHaveCount(0);
  await expect(page.getByRole("region", { name: /portfolio/i })).toHaveCount(0);

  const chat = await page.request.post("/api/chat", {
    data: { message: "Show portfolio projects", history: [] },
  });
  expect(chat.status()).toBe(503);
  await expect(chat.json()).resolves.toEqual({
    error: "Portfolio content is incomplete",
  });
});

test("the admin surface has been removed", async ({ page }) => {
  const response = await page.goto("/admin");

  expect(response?.status()).toBe(404);
  await expect(page.getByLabel("Admin password")).toHaveCount(0);

  const removedApi = await page.request.post("/api/admin/content", {
    data: { action: "restore" },
  });
  expect(removedApi.status()).toBe(404);
});
