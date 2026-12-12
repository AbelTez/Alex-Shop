import { expect, test } from "@playwright/test";
import { dismissCookieBanner, gotoFresh, openFirstListing } from "./helpers";

/**
 * The revenue path: browse → filter → listing → cart → guest checkout.
 * If this suite is green, the thing a buyer actually does still works.
 */

test.describe("Buyer funnel", () => {
  test("home page renders the marketplace shell", async ({ page }) => {
    await gotoFresh(page, "/");
    await expect(page).toHaveTitle(/Rabbit/i);
    await expect(page.locator("#main-content")).toBeVisible();
    // Primary nav is translated through the i18n layer.
    await expect(page.getByRole("link", { name: /^Phones$/ }).first()).toBeVisible();
  });

  test("browses a collection and opens a listing", async ({ page }) => {
    await gotoFresh(page, "/collections/all");
    const cards = page.locator('a[href^="/product/"]');
    await expect(cards.first()).toBeVisible({ timeout: 25_000 });
    expect(await cards.count()).toBeGreaterThan(0);

    await openFirstListing(page, "all");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("filtering by URL narrows results and keeps the query shareable", async ({
    page,
  }) => {
    await gotoFresh(page, "/collections/all");
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible({
      timeout: 25_000,
    });
    const unfiltered = await page.locator('a[href^="/product/"]').count();

    await page.goto("/collections/all?fulfillmentType=booking");
    await dismissCookieBanner(page);
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible({
      timeout: 25_000,
    });
    const filtered = await page.locator('a[href^="/product/"]').count();

    expect(filtered).toBeLessThan(unfiltered);
    // The filter lives in the URL, so the view is shareable and back-navigable.
    expect(page.url()).toContain("fulfillmentType=booking");
  });

  test("search reaches the results view", async ({ page }) => {
    await gotoFresh(page, "/collections/all?search=jacket");

    // The heading is duplicated for mobile and desktop breakpoints, so match
    // only the one actually rendered at this viewport.
    await expect(
      page.locator("h1:visible", { hasText: /Results for/i }).first(),
    ).toBeVisible({ timeout: 25_000 });

    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible();
  });

  test("adds a buy-now listing to the cart and reaches guest checkout", async ({
    page,
  }) => {
    await gotoFresh(page, "/collections/smartphones");
    const firstCard = page.locator('a[href^="/product/"]').first();
    await expect(firstCard).toBeVisible({ timeout: 25_000 });
    await firstCard.click();
    await expect(page).toHaveURL(/\/product\//);

    const addToCart = page.getByRole("button", { name: /^Add to Cart$/ }).first();
    await expect(addToCart).toBeVisible({ timeout: 20_000 });
    await addToCart.click();

    // The drawer opens on a successful add.
    const drawer = page.getByRole("dialog", { name: /shopping cart/i });
    await expect(drawer).toBeVisible({ timeout: 15_000 });

    await drawer.getByRole("button", { name: /^Checkout$/ }).click();
    await expect(page).toHaveURL(/\/checkout/, { timeout: 20_000 });

    // Guest checkout: no sign-in wall in front of the payment step.
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });

  test("an unknown route renders the 404 page rather than a blank screen", async ({
    page,
  }) => {
    await gotoFresh(page, "/no-such-page");
    await expect(page.getByText(/Page not found/i).first()).toBeVisible();
  });
});
