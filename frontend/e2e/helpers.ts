import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Seeded demo accounts, mirroring `src/mocks/handlers/authHandlers.ts`. */
export const DEMO = {
  buyer: { email: "guest@example.com", password: "password123" },
  seller: { email: "seller@rabbitstore.com", password: "seller123" },
  admin: { email: "admin@rabbitstore.com", password: "admin123" },
};

/**
 * MSW persists its data to localStorage, so each test starts from the seed by
 * clearing storage before the app boots.
 */
export async function gotoFresh(page: Page, path = "/") {
  // Clear once, after the first load. An addInitScript would re-run on every
  // navigation and silently wipe the session mid-test.
  await page.goto(path);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
    } catch {
      // Storage may be unavailable; the app tolerates that.
    }
  });
  await page.reload();
  await dismissCookieBanner(page);
}

/** The consent banner overlays bottom-of-page controls, so accept it up front. */
export async function dismissCookieBanner(page: Page) {
  const accept = page.getByRole("button", { name: /accept all/i });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click();
  }
}

/** Signs in through the real login form rather than seeding a session. */
export async function signIn(page: Page, who: keyof typeof DEMO) {
  const { email, password } = DEMO[who];
  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /^log in$/i }).click();
  await expect(page).not.toHaveURL(/\/login$/, { timeout: 20_000 });
}

/** Opens the first listing on a collection page and waits for the detail view. */
export async function openFirstListing(page: Page, collection = "all") {
  await page.goto(`/collections/${collection}`);
  await dismissCookieBanner(page);
  const firstCard = page.locator('a[href^="/product/"]').first();
  await expect(firstCard).toBeVisible({ timeout: 25_000 });
  await firstCard.click();
  await expect(page).toHaveURL(/\/product\//);
}
