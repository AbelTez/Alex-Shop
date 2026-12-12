import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { useEffect, useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { createListing } from "../api/listingsApi.ts";
import MarketplaceBar from "../components/Layout/MarketplaceBar.tsx";
import ComparisonDrawer from "../components/Marketplace/ComparisonDrawer.tsx";
import ProductCard from "../components/Product/ProductCard.jsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import {
  attachQuerySyncListeners,
  createAppQueryClient,
} from "../lib/queryClient.ts";
import Collection from "../pages/Collection.jsx";
import Wishlist from "../pages/Wishlist.jsx";
import type { BuyNowListing } from "../types/listing.ts";
import {
  computeCategoryMedianBenchmark,
  computeListingLandedCost,
  computeMedianNumber,
  evaluateComparisonMatrix,
} from "../utils/comparisonMath.ts";
import {
  buildSavedSearchLabel,
  evaluateSavedSearchAlert,
} from "../utils/savedSearchHelpers.ts";

function Track3TestShell({
  children,
  initialEntries = ["/"],
}: {
  children: React.ReactNode;
  initialEntries?: string[];
}) {
  const [client] = useState(() => createAppQueryClient());
  useEffect(() => attachQuerySyncListeners(client), [client]);

  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ProductProvider>
          <MarketplaceProvider>
            <OrderProvider>
              <WishlistProvider>
                <CartProvider>
                  <MemoryRouter initialEntries={initialEntries}>
                    <MarketplaceBar />
                    {children}
                    <ComparisonDrawer />
                  </MemoryRouter>
                </CartProvider>
              </WishlistProvider>
            </OrderProvider>
          </MarketplaceProvider>
        </ProductProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("Phase 7 Track 3: Saved-Search Alerts & Ranked Value Comparison", () => {
  it("computes medians, landed costs, polarity-aware spec winners (low km / high storage), and composite value ranks", () => {
    expect(computeMedianNumber([])).toBeNull();
    expect(computeMedianNumber([300, 100, 200])).toBe(200);
    expect(computeMedianNumber([100, 200, 400, 500])).toBe(300);

    const phone1 = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!; // S24 Ultra $1050
    const phone3 = SEED_LISTINGS.find((l) => l._id === "lst-phone-003")!; // Pixel 9 $740

    const phone1Landed = computeListingLandedCost(phone1, "Ethiopia");
    // $1050 >= $100 free std shipping + 15% Ethiopia VAT ($157.50) = $1207.50
    expect(phone1Landed.estimatedShippingUsd).toBe(0);
    expect(phone1Landed.estimatedTaxUsd).toBe(157.5);
    expect(phone1Landed.landedTotalUsd).toBe(1207.5);

    // Smartphones median across [$740, $890, $1050] = $890
    const pixelMedian = computeCategoryMedianBenchmark(phone3, SEED_LISTINGS);
    expect(pixelMedian.medianPriceUsd).toBe(890);
    expect(pixelMedian.percentVsMedian).toBe(-17);
    expect(pixelMedian.badgeLabel).toBe("17% below median");

    const phoneAnalysis = evaluateComparisonMatrix(
      [phone1, phone3],
      SEED_LISTINGS,
      "Ethiopia",
    );
    const storageRow = phoneAnalysis.specRows.find((r) => r.key === "storageGb");
    expect(storageRow?.winnerIndices).toEqual([0]); // 256GB > 128GB
    expect(storageRow?.winnerLabel).toBe("Most storage");
    expect(phoneAnalysis.landedCostWinnerIndices).toEqual([1]); // Pixel 9 cheaper landed cost
    expect(phoneAnalysis.ratingWinnerIndices).toEqual([0]); // 4.9 > 4.7

    // Cars: lower mileageKm must win, newer year must win, local inspection has $0 checkout shipping/tax
    const car1 = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!; // 2022 Corolla, 34,200 km
    const car2 = SEED_LISTINGS.find((l) => l._id === "lst-car-002")!; // 2020 Tucson, 61,500 km
    const carAnalysis = evaluateComparisonMatrix(
      [car1, car2],
      SEED_LISTINGS,
      "Ethiopia",
    );
    expect(carAnalysis.items[0].landedCost.estimatedShippingUsd).toBe(0);
    const mileageRow = carAnalysis.specRows.find((r) => r.key === "mileageKm");
    const yearRow = carAnalysis.specRows.find((r) => r.key === "year");
    expect(mileageRow?.winnerIndices).toEqual([0]);
    expect(mileageRow?.winnerLabel).toBe("Lowest km");
    expect(yearRow?.winnerIndices).toEqual([0]);
    expect(yearRow?.winnerLabel).toBe("Newest");
  });

  it("saves Collection URL watchlists, detects live new-listing & price-drop alerts via shared filter engine, and marks seen cleanly", async () => {
    expect(
      buildSavedSearchLabel({
        collection: "smartphones",
        searchKey: "brand=Samsung&maxPrice=950",
      }),
    ).toContain("Under $950");

    // Price-drop evaluation unit check on Pixel 9 vs higher baseline
    const pixel = SEED_LISTINGS.find((l) => l._id === "lst-phone-003")!;
    const dropEval = evaluateSavedSearchAlert(
      {
        id: "w-drop",
        label: "Smartphones · Under $800",
        collection: "smartphones",
        searchKey: "maxPrice=800",
        path: "/collections/smartphones?maxPrice=800",
        maxPrice: 800,
        baselineListingIds: [pixel._id],
        baselinePrices: { [pixel._id]: 790 },
        createdAt: "2026-12-10T00:00:00.000Z",
        lastCheckedAt: "2026-12-10T00:00:00.000Z",
      },
      SEED_LISTINGS,
    );
    expect(dropEval.priceDropListings.map((l) => l._id)).toContain(pixel._id);
    expect(dropEval.unreadCount).toBe(1);

    const { container } = render(
      <Track3TestShell initialEntries={["/collections/smartphones?maxPrice=950"]}>
        <main>
          <Routes>
            <Route path="/collections/:collection" element={<Collection />} />
            <Route path="/wishlist" element={<Wishlist />} />
          </Routes>
        </main>
      </Track3TestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Google Pixel 9 5G (128GB · Adama Direct)"),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Save Search Alert/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Watching Search/i }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText("Saved Search Alerts (1)")).toBeInTheDocument();
    });

    const a11yCollection = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yCollection.violations).toEqual([]);

    // Publish a new smartphone matching <= $950 and verify live watchlist alert updates
    const templatePhone = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-003",
    ) as BuyNowListing;
    await createListing({
      name: "Nothing Phone 2a Plus 5G",
      brand: "Nothing",
      categoryId: "smartphones",
      category: "Smartphones",
      sellerId: "seller-techpulse",
      status: "published",
      variants: [
        {
          ...templatePhone.variants[0],
          sku: "NTH-2AP-128",
          price: 499,
          originalPrice: 549,
        },
      ],
    });

    await waitFor(() => {
      expect(screen.getByText("1 New Match")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Alerts \(1 new\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Mark Seen/i }));
    await waitFor(() => {
      expect(screen.queryByText("1 New Match")).not.toBeInTheDocument();
    });
  });

  it("renders ranked winner badges, Est. Landed Cost, Category Median, and passes axe-core inside ComparisonDrawer", async () => {
    const phone1 = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
    const phone3 = SEED_LISTINGS.find((l) => l._id === "lst-phone-003")!;

    const { container } = render(
      <Track3TestShell>
        <main>
          <h1>Compare Demo</h1>
          <div className="grid grid-cols-2">
            <ProductCard item={phone1} onQuickView={() => {}} />
            <ProductCard item={phone3} onQuickView={() => {}} />
          </div>
        </main>
      </Track3TestShell>,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Add Samsung Galaxy S24 Ultra 5G \(Factory Unlocked\) to compare/i,
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /Add Google Pixel 9 5G \(128GB · Adama Direct\) to compare/i,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare (2)" }));

    await waitFor(() => {
      expect(
        screen.getByText("Side-by-Side Comparison (2 of 3)"),
      ).toBeInTheDocument();
      expect(screen.getByText("17% below median")).toBeInTheDocument();
    });

    expect(screen.getByText(/#1 Best Value/)).toBeInTheDocument();
    expect(screen.getByText("Est. Landed Cost")).toBeInTheDocument();
    expect(screen.getByText("Category Median")).toBeInTheDocument();
    expect(screen.getByText("Most storage")).toBeInTheDocument();
    expect(screen.getByText("Lowest")).toBeInTheDocument();
    expect(screen.getByText("Top Rated")).toBeInTheDocument();

    const a11yDrawer = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yDrawer.violations).toEqual([]);
  });
});
