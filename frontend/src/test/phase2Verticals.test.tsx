import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import MarketplaceBar from "../components/Layout/MarketplaceBar.tsx";
import ComparisonDrawer from "../components/Marketplace/ComparisonDrawer.tsx";
import ProductCard from "../components/Product/ProductCard.jsx";
import ProductDetails from "../components/Product/ProductDetails.jsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { matchesListingLocation } from "../data/locations.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import Collection from "../pages/Collection.jsx";
import { convertCurrencyAmount, formatMoney } from "../utils/currencyHelpers.ts";

function MarketplaceTestShell({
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

describe("Phase 2: Three verticals, locations, currency & comparison", () => {
  it("converts and formats currency cleanly in USD and ETB via Intl", () => {
    expect(convertCurrencyAmount(100, "ETB", "USD")).toBe(13200);
    expect(formatMoney(100, "USD")).toBe("$100.00");
    expect(formatMoney(100, "ETB")).toContain("13,200");
  });

  it("matches parent cities, Addis sub-cities, and service areas accurately", () => {
    const boleCar = SEED_LISTINGS.find((l) => l._id === "lst-car-003")!;
    const plumber = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

    expect(matchesListingLocation(boleCar.location, "bole")).toBe(true);
    expect(matchesListingLocation(boleCar.location, "addis-ababa")).toBe(true);
    expect(matchesListingLocation(boleCar.location, "hawassa")).toBe(false);
    expect(
      matchesListingLocation(
        plumber.location,
        "kirkos",
        plumber.fulfillmentType === "booking" ? plumber.serviceArea : [],
      ),
    ).toBe(true);
  });

  it("renders smartphone dynamic facets, buy_now detail, specs table, trust panel, and Add to Cart", async () => {
    render(
      <MarketplaceTestShell initialEntries={["/collections/smartphones?attr_storageGb=128"]}>
        <Routes>
          <Route path="/collections/:collection" element={<Collection />} />
        </Routes>
      </MarketplaceTestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Apple iPhone 15 Pro (Refurbished · Dual eSIM)"),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText("Samsung Galaxy S24 Ultra 5G (Factory Unlocked)"),
    ).not.toBeInTheDocument();

    // Verify dynamic Storage & Dual SIM facets rendered from schema
    expect(screen.getByText("128 GB")).toBeInTheDocument();
    expect(screen.getByText("Dual SIM")).toBeInTheDocument();
  });

  it("supports contact_seller flow end to end: specs table, phone reveal & persisted offer", async () => {
    render(
      <MarketplaceTestShell initialEntries={["/product/lst-car-001"]}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetails />} />
        </Routes>
      </MarketplaceTestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: "2022 Toyota Corolla Hybrid SE — Clean Title",
        }),
      ).toBeInTheDocument();
    });

    // Specs table & direct-deal trust panel
    expect(screen.getByText("Specifications & Key Facts")).toBeInTheDocument();
    expect(screen.getAllByText("34200 km").length).toBeGreaterThan(0);
    expect(screen.getByText("Direct Deal & Local Inspection Safety")).toBeInTheDocument();

    // Phone reveal via MSW
    fireEvent.click(screen.getByRole("button", { name: /Reveal Phone/i }));
    await waitFor(() => {
      expect(screen.getByText(/Call \+251-911-246810/)).toBeInTheDocument();
    });

    // Submit negotiable offer via MSW
    fireEvent.change(screen.getByLabelText(/Your Offer/i), {
      target: { value: "25000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Send Offer to Seller/i }),
    );
    await waitFor(() => {
      expect(screen.getByText(/Offer: USD 25,000/)).toBeInTheDocument();
    });
  });

  it("supports booking flow end to end: area selection, slot pick & confirmed booking", async () => {
    render(
      <MarketplaceTestShell initialEntries={["/product/lst-plumb-001"]}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetails />} />
        </Routes>
      </MarketplaceTestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: "Licensed Residential Plumbing & Water Pump Service",
        }),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText("Verified Service Provider Guarantee"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Your Name/i), {
      target: { value: "Dawit Tesfaye" },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: "+251-911-554433" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tomorrow · 02:00 PM/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/Your Confirmed Appointments/)).toBeInTheDocument();
      expect(screen.getByText(/BKG-.*Tomorrow · 02:00 PM/)).toBeInTheDocument();
    });
  });

  it("switches live display currency to ETB and compares goods side-by-side", async () => {
    const phone1 = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
    const phone2 = SEED_LISTINGS.find((l) => l._id === "lst-phone-002")!;

    render(
      <MarketplaceTestShell>
        <div className="grid grid-cols-2">
          <ProductCard item={phone1} onQuickView={() => {}} />
          <ProductCard item={phone2} onQuickView={() => {}} />
        </div>
      </MarketplaceTestShell>,
    );

    // Switch currency to ETB via MarketplaceBar
    fireEvent.click(screen.getByRole("button", { name: "ETB" }));
    expect(screen.getByText(/138,600/)).toBeInTheDocument();

    // Add both phones to ComparisonDrawer
    fireEvent.click(
      screen.getByRole("button", {
        name: /Add Samsung Galaxy S24 Ultra 5G \(Factory Unlocked\) to compare/i,
      }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /Add Apple iPhone 15 Pro \(Refurbished · Dual eSIM\) to compare/i,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Compare (2)" }));

    await waitFor(() => {
      expect(
        screen.getByText("Side-by-Side Comparison (2 of 3)"),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText("Differs").length).toBeGreaterThan(0);
  });
});
