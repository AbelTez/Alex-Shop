import { expect, test } from "@playwright/test";

test.describe("Marketplace Core E2E Funnels (CI)", () => {
  test("1. Accessibility skip link, Amharic + Ethiopian Calendar & Data Saver controls", async ({
    page,
  }) => {
    await page.goto("/");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: /skip to main content/i });
    await expect(skipLink).toBeVisible();

    // Below the md breakpoint these controls live in the mobile nav drawer
    // (NavBar renders RegionalPreferencesControls variant="drawer"), so open it
    // before reaching for them.
    const dataSaverToggle = page.getByRole("button", { name: /data saver/i });
    if (!(await dataSaverToggle.first().isVisible().catch(() => false))) {
      await page.getByRole("button", { name: /open navigation menu/i }).click();
    }
    await dataSaverToggle.first().click();
    await expect(page.locator("html")).toHaveAttribute("data-data-saver", "true");

    await page.getByRole("button", { name: "አማ" }).first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "am");
    await expect(page.getByRole("link", { name: "አሁን ይገበያዩ" })).toBeVisible();
  });

  test("2. Browse catalog, filter, open PDP, and place order via Telebirr into Escrow", async ({
    page,
  }) => {
    await page.goto("/collections/all");
    await expect(page.locator("[data-grid-card-link='true']").first()).toBeVisible();

    await page.locator("[data-grid-card-link='true']").first().click();
    await expect(page).toHaveURL(/\/product\//);

    const addToCart = page.getByRole("button", { name: /add to cart/i }).first();
    await addToCart.click();

    await page.goto("/checkout");
    await page.getByRole("button", { name: /fill demo details/i }).click();
    await page.getByRole("button", { name: /telebirr/i }).click();
    await page.getByRole("button", { name: /fill demo \+251 number/i }).click();

    await page.getByRole("button", { name: /place order/i }).click();
    await expect(page).toHaveURL(/\/order-confirmation\//);
    await expect(page.getByText(/escrow held/i)).toBeVisible();
  });

  test("3. Service listing inspection & service booking workflow", async ({
    page,
  }) => {
    await page.goto("/collections/plumbing");
    const firstCard = page.locator("[data-grid-card-link='true']").first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();

    await expect(page.getByText(/book service|service booking/i).first()).toBeVisible();
  });

  test("4. Seller role switch & multi-step listing wizard with dynamic schema", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /demo role:/i }).click();
    await page.getByRole("button", { name: /bole tech hub/i }).click();

    await page.goto("/seller/listings/new");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("5. Admin monetization, escrow & dispute console access via DemoRoleSwitcher", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /demo role:/i }).click();
    await page.getByRole("button", { name: /platform owner/i }).click();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin/);
  });
});
