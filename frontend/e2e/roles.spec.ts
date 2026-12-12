import { expect, test } from "@playwright/test";
import { dismissCookieBanner, gotoFresh, signIn } from "./helpers";

/**
 * Proves all three sides of the marketplace are reachable with the seeded
 * accounts, and that the route guards actually guard.
 */

test.describe("Route guards", () => {
  test("sends an anonymous visitor from an account route to sign-in", async ({
    page,
  }) => {
    await gotoFresh(page, "/my-orders");
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });

  test("refuses the admin area to a signed-in buyer", async ({ page }) => {
    await gotoFresh(page, "/");
    await signIn(page, "buyer");
    await page.goto("/admin");
    await dismissCookieBanner(page);

    // Guard renders a 403 instead of the dashboard.
    await expect(page.getByText(/Admin Access Required/i)).toBeVisible({
      timeout: 20_000,
    });
  });
});

test.describe("Three roles", () => {
  test("buyer can reach their orders", async ({ page }) => {
    await gotoFresh(page, "/");
    await signIn(page, "buyer");
    await page.goto("/my-orders");
    await dismissCookieBanner(page);
    await expect(page).toHaveURL(/\/my-orders/);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test("seller reaches a dashboard for the store they own", async ({ page }) => {
    await gotoFresh(page, "/");
    await signIn(page, "seller");
    await page.goto("/seller/dashboard");
    await dismissCookieBanner(page);

    // The seller account owns Bole Tech Hub, so the dashboard's store picker
    // must resolve to it rather than falling back to an arbitrary store.
    const storePicker = page
      .locator("select")
      .filter({ has: page.locator('option[value="bole-tech-hub"]') })
      .first();
    await expect(storePicker).toHaveValue("bole-tech-hub", { timeout: 25_000 });
  });

  test("seller can open the listing wizard", async ({ page }) => {
    await gotoFresh(page, "/");
    await signIn(page, "seller");
    await page.goto("/seller/listings/new");
    await dismissCookieBanner(page);
    await expect(page).toHaveURL(/\/seller\/listings\/new/);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
      timeout: 25_000,
    });
  });

  test("admin reaches the moderation queue and monetization console", async ({
    page,
  }) => {
    await gotoFresh(page, "/");
    await signIn(page, "admin");

    await page.goto("/admin/moderation");
    await dismissCookieBanner(page);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
      timeout: 25_000,
    });

    await page.goto("/admin/monetization");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
      timeout: 25_000,
    });
  });
});

test.describe("Demo role switcher", () => {
  test("switches from buyer to admin without typing credentials", async ({
    page,
  }) => {
    await gotoFresh(page, "/");

    await page.getByRole("button", { name: /^Demo/ }).click();
    const panel = page.getByRole("group", { name: /demo role switcher/i });
    await expect(panel).toBeVisible();

    await panel.getByRole("button", { name: /^Admin/ }).click();
    await expect(page).toHaveURL(/\/admin/, { timeout: 25_000 });
    await expect(page.getByText(/Admin Access Required/i)).toHaveCount(0);
  });
});
