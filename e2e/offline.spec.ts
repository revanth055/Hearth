import { test, expect } from "@playwright/test";

test("reads and searches notes while the browser is offline", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByText("Hearth")).toBeVisible();

  await context.setOffline(true);

  const searchInput = page.getByPlaceholder("Search titles, tags, and bodies...");
  await searchInput.fill("Generator");
  await expect(page.getByText("Generator Maintenance Checklist")).toBeVisible();

  await context.setOffline(false);
});
