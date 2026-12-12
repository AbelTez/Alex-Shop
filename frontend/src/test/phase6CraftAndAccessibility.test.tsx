import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createListing } from "../api/listingsApi.ts";
import { respondToThreadOffer } from "../api/chatApi.ts";
import Checkout from "../components/Cart/Checkout.jsx";
import DemoRoleSwitcher from "../components/Common/DemoRoleSwitcher.tsx";
import Header from "../components/Common/Header.jsx";
import Hero from "../components/Layout/Hero.jsx";
import MarketplaceBar from "../components/Layout/MarketplaceBar.tsx";
import ListingTrustPanel from "../components/Marketplace/ListingTrustPanel.tsx";
import FilterSideBar from "../components/Product/FilterSideBar.jsx";
import ProductGrid from "../components/Product/ProductGrid.tsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { getLocaleDirection, translate } from "../i18n/translations.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import Collection from "../pages/Collection.jsx";
import MessagesInboxPage from "../pages/MessagesInboxPage.tsx";
import OrderConfirmationPage from "../pages/OrderConfirmationPage.jsx";
import { validateEthiopianMobilePayment } from "../utils/checkoutHelpers.ts";
import {
  formatEthiopianPhone,
  formatMarketplaceDate,
  toEthiopianDate,
} from "../utils/ethiopianDate.ts";
import {
  cacheCatalogSnapshot,
  flushOfflineDraftQueue,
  optimizeImageUrl,
  queueOfflineDraft,
  readCachedCatalogSnapshot,
  readOfflineDraftQueue,
} from "../utils/offlineCache.ts";

function Phase6TestShell({
  children,
  initialEntries = ["/"],
}: {
  children: React.ReactNode;
  initialEntries?: string[];
}) {
  const client = createAppQueryClient();
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ProductProvider>
          <MarketplaceProvider>
            <OrderProvider>
              <WishlistProvider>
                <CartProvider>
                  <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
                </CartProvider>
              </WishlistProvider>
            </OrderProvider>
          </MarketplaceProvider>
        </ProductProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

async function runAxeWithoutJsdomContrast(container: HTMLElement) {
  return axe.run(container, {
    rules: {
      // jsdom does not compute painted CSS pixel colors/background contrast.
      "color-contrast": { enabled: false },
    },
  });
}

describe("Phase 6: Accessibility, Ethiopia Localization, Offline PWA & Localized Payments", () => {
  afterEach(() => {
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    delete document.documentElement.dataset.dataSaver;
    window.localStorage.clear();
  });

  it("audits Storefront, Trust Panel, Messages Inbox & Localized Checkout with axe-core (0 WCAG violations)", async () => {
    const sampleListings = SEED_LISTINGS.slice(0, 3);
    const { container: storeContainer, unmount: unmountStore } = render(
      <Phase6TestShell initialEntries={["/"]}>
        <header>
          <MarketplaceBar />
        </header>
        <main id="main-content">
          <Hero />
          <section aria-label="Marketplace listings">
            <h2>Featured Listings</h2>
            <ProductGrid products={sampleListings} />
          </section>
          <section aria-label="Seller verification details">
            <ListingTrustPanel listing={sampleListings[0]} />
          </section>
        </main>
        <DemoRoleSwitcher />
      </Phase6TestShell>,
    );

    const storeAudit = await runAxeWithoutJsdomContrast(storeContainer);
    expect(storeAudit.violations).toEqual([]);
    unmountStore();

    const { container: inboxContainer } = render(
      <Phase6TestShell initialEntries={["/messages/thr-seed-corolla"]}>
        <main>
          <Routes>
            <Route path="/messages/:threadId" element={<MessagesInboxPage />} />
          </Routes>
        </main>
      </Phase6TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText("Marketplace Inbox")).toBeInTheDocument();
    });
    const inboxAudit = await runAxeWithoutJsdomContrast(inboxContainer);
    expect(inboxAudit.violations).toEqual([]);
  });

  it("supports arrow-key, Home, and End keyboard navigation across ProductGrid cards", () => {
    const cards = SEED_LISTINGS.slice(0, 4);
    render(
      <Phase6TestShell>
        <ProductGrid products={cards} />
      </Phase6TestShell>,
    );

    const links = Array.from(
      document.querySelectorAll<HTMLElement>("[data-grid-card-link='true']"),
    );
    expect(links.length).toBe(4);

    links[0].focus();
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(links[1]);

    fireEvent.keyDown(links[1], { key: "End" });
    expect(document.activeElement).toBe(links[3]);

    fireEvent.keyDown(links[3], { key: "ArrowRight" });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(links[3]);

    fireEvent.keyDown(links[3], { key: "Home" });
    expect(document.activeElement).toBe(links[0]);
  });

  it("converts dates accurately to the Ethiopian Calendar and formats Ethiopian mobile numbers", () => {
    const enqutatash = toEthiopianDate("2026-09-11T12:00:00Z");
    expect(enqutatash).toMatchObject({
      year: 2019,
      month: 1,
      day: 1,
      monthNameEn: "Meskerem",
    });

    const tahsasDate = toEthiopianDate("2026-12-12T12:00:00Z");
    expect(tahsasDate).toMatchObject({
      year: 2019,
      month: 4,
      day: 3,
      monthNameEn: "Tahsas",
    });

    const formattedAm = formatMarketplaceDate("2026-12-12T12:00:00Z", "am");
    expect(formattedAm).toContain("ታኅሣሥ 3፣ 2019 ዓ.ም.");

    expect(formatEthiopianPhone("0911234567")).toBe("+251 91 123 4567");
    expect(formatEthiopianPhone("251712345678")).toBe("+251 71 234 5678");
    expect(getLocaleDirection("am")).toBe("ltr");
    expect(getLocaleDirection("ar")).toBe("rtl");
    expect(translate("am", "hero.shopNow")).toBe("አሁን ይገበያዩ");
  });

  it("switches MarketplaceBar locale to Amharic (አማ), updating document lang, Hero CTA, and OrderConfirmation Ethiopian dates", async () => {
    render(
      <Phase6TestShell>
        <MarketplaceBar />
        <Hero />
      </Phase6TestShell>,
    );

    const amButton = screen.getByRole("button", { name: "አማ" });
    fireEvent.click(amButton);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("am");
    });
    expect(screen.getByRole("link", { name: "አሁን ይገበያዩ" })).toBeInTheDocument();
  });

  it("applies Data Saver compression and queues + flushes offline seller drafts via live listings API", async () => {
    const compressed = optimizeImageUrl(
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80",
      true,
    );
    expect(compressed).toContain("w=360");
    expect(compressed).toContain("q=45");

    const rawUrl =
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1200";
    expect(optimizeImageUrl(rawUrl, false)).toBe(rawUrl);

    await cacheCatalogSnapshot(SEED_LISTINGS.slice(0, 5));
    expect(readCachedCatalogSnapshot().length).toBe(5);

    await queueOfflineDraft({
      name: "Offline Samsung S24 Draft",
      description: "Queued during Addis Ababa 3G drop",
      categoryId: "smartphones",
      fulfillmentType: "buy_now",
      basePrice: 890,
      price: 890,
      sellerId: "seller-techpulse",
      location: { city: "Addis Ababa", subCity: "Bole" },
      variants: [
        {
          sku: "OFF-S24-BLK-256",
          size: "256GB",
          color: "Black",
          price: 890,
          stock: 2,
          images: [],
        },
      ],
    });
    expect(readOfflineDraftQueue().length).toBe(1);

    const { flushed, remaining } = await flushOfflineDraftQueue(async (payload) =>
      createListing(payload as never),
    ).then((res) => ({
      flushed: res.syncedCount,
      remaining: readOfflineDraftQueue().length,
    }));
    expect(flushed).toBe(1);
    expect(remaining).toBe(0);
  });

  it("validates Ethiopian payment rails and places a Telebirr Checkout order into Escrow Held with axe audit", async () => {
    const invalidTelebirr = validateEthiopianMobilePayment({
      method: "telebirr",
      phone: "12345",
    });
    expect(invalidTelebirr.isValid).toBe(false);

    const validChapa = validateEthiopianMobilePayment({
      method: "chapa",
      phone: "0911234567",
      chapaChannel: "Awash Birr",
    });
    expect(validChapa.isValid).toBe(true);
    expect(validChapa.normalizedPhone).toBe("+251 91 123 4567");

    // Accept seeded negotiated offer so /checkout opens with agreed-offer handoff
    await respondToThreadOffer("thr-seed-corolla", "ofr-seed-101", {
      action: "accept",
      actorRole: "seller",
      actorName: "Kazanchis Verified Motors",
    });

    const { container } = render(
      <Phase6TestShell
        initialEntries={[
          "/checkout?threadId=thr-seed-corolla&offerId=ofr-seed-101",
        ]}
      >
        <main>
          <MarketplaceBar />
          <Routes>
            <Route path="/checkout" element={<Checkout />} />
            <Route
              path="/order-confirmation/:id"
              element={<OrderConfirmationPage />}
            />
          </Routes>
        </main>
      </Phase6TestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Escrow Offer Handoff · Negotiated Deal Locked/),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Details/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Telebirr/i }));

    const checkoutAudit = await runAxeWithoutJsdomContrast(container);
    expect(checkoutAudit.violations).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo \+251 Number/i }));
    fireEvent.click(screen.getByRole("button", { name: /Pay Agreed Price in Escrow/i }));

    await waitFor(() => {
      expect(screen.getByText(/Escrow held:/i)).toBeInTheDocument();
    });

    // Switch to Amharic after order confirmation to verify Ethiopian Calendar dates render live
    fireEvent.click(screen.getByRole("button", { name: "አማ" }));
    await waitFor(() => {
      const ethiopianDates = screen.getAllByText(/ዓ\.ም\./);
      expect(ethiopianDates.length).toBeGreaterThanOrEqual(2);
    });
  });

  it("allows one-click switching between Guest/Buyer/Seller/Admin roles via DemoRoleSwitcher", async () => {
    render(
      <Phase6TestShell initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<div>Store Home</div>} />
          <Route
            path="/seller/dashboard"
            element={<div>Seller Studio Landing</div>}
          />
          <Route path="/admin" element={<div>Admin Console Landing</div>} />
        </Routes>
        <DemoRoleSwitcher />
      </Phase6TestShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Demo Role: Guest/i }));
    expect(
      screen.getByRole("link", { name: /Standard Sign-In/i }),
    ).toHaveAttribute("href", "/login");

    fireEvent.click(screen.getByRole("button", { name: /Seller/i }));
    await waitFor(() => {
      expect(screen.getByText("Seller Studio Landing")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Demo Role: Seller/i }),
    ).toBeInTheDocument();
  });

  it("renders streamlined 2-tier Header without Topbar, supports inline search and mobile drawer controls, and passes axe-core", async () => {
    const { container } = render(
      <Phase6TestShell initialEntries={["/"]}>
        <Header />
        <main id="main-content">
          <h1>Marketplace Home</h1>
          <Routes>
            <Route path="/" element={<div>Home View</div>} />
            <Route path="/collections/:slug" element={<div>Search Results View</div>} />
          </Routes>
        </main>
      </Phase6TestShell>,
    );

    expect(screen.queryByText(/we ship world wide/i)).toBeNull();
    expect(screen.getAllByLabelText("Search products").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Marketplace categories" }),
    ).toBeInTheDocument();

    const headerAudit = await runAxeWithoutJsdomContrast(container);
    expect(headerAudit.violations).toEqual([]);

    // Open mobile drawer and verify portal isolation + Amharic switch from mobile menu
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "Mobile navigation" });
    expect(drawer).toHaveAttribute("aria-hidden", "false");
    expect(drawer.closest("header")).toBeNull();

    // Close mobile drawer, then open cart drawer and confirm it portals outside sticky/blur <header>
    fireEvent.click(screen.getByRole("button", { name: "Close navigation menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Cart \(/i }));
    const cartDrawer = screen.getByRole("dialog", { name: "Shopping cart" });
    expect(cartDrawer).toHaveAttribute("aria-hidden", "false");
    expect(cartDrawer.closest("header")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close shopping cart" }));

    const amButtons = screen.getAllByRole("button", { name: "አማ" });
    fireEvent.click(amButtons[amButtons.length - 1]);
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("am");
    });

    // Submit inline search directly to results route
    const searchInput = screen.getAllByLabelText("Search products")[0];
    fireEvent.change(searchInput, { target: { value: "galaxy" } });
    fireEvent.submit(searchInput.closest("form")!);
    await waitFor(() => {
      expect(screen.getByText("Search Results View")).toBeInTheDocument();
    });
  });

  it("prevents horizontal scroll overflow inside FilterSideBar even with long labels", async () => {
    const sampleFacets = {
      category: { "Plumbing & Pipework Services": 3, Smartphones: 2 },
      location: { bole: 4, kazanchis: 3 },
      brand: { "Kazanchis Verified Motors & Heavy Equipment": 2, Samsung: 1 },
      size: { S: 2, M: 3, "256GB": 1 },
      color: { Black: 4, Blue: 2 },
    };

    const { container } = render(
      <Phase6TestShell initialEntries={["/collections/all"]}>
        <main>
          <h1>Collection</h1>
          <FilterSideBar facets={sampleFacets} collection="all" />
        </main>
      </Phase6TestShell>,
    );

    const rootFilterBox = container.querySelector("main > div");
    expect(rootFilterBox?.className).toContain("overflow-x-hidden");
    const verticalScrollGroups = container.querySelectorAll(".overflow-y-auto");
    verticalScrollGroups.forEach((group) => {
      expect(group.className).toContain("overflow-x-hidden");
    });

    const audit = await runAxeWithoutJsdomContrast(container);
    expect(audit.violations).toEqual([]);
  });

  it("keeps Collection desktop filter aside sticky while scrolling items and free of horizontal overflow", async () => {
    const { container } = render(
      <Phase6TestShell initialEntries={["/collections/all"]}>
        <main>
          <Routes>
            <Route path="/collections/:collection" element={<Collection />} />
          </Routes>
        </main>
      </Phase6TestShell>,
    );

    const layoutRoot = container.querySelector("main > div");
    expect(layoutRoot?.className).toContain("lg:h-[calc(100vh-6.5rem)]");
    expect(layoutRoot?.className).toContain("lg:overflow-hidden");

    const aside = container.querySelector("aside");
    expect(aside).not.toBeNull();
    expect(aside?.className).toContain("lg:sticky");
    expect(aside?.className).toContain("lg:self-start");
    expect(aside?.className).toContain("overflow-x-hidden");

    const itemsColumn = aside?.nextElementSibling;
    expect(itemsColumn?.className).toContain("lg:overflow-y-auto");
  });
});
