import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import ProductCard from "../components/Product/ProductCard.jsx";
import ProductInfoAccordions from "../components/Product/ProductInfoAccordions.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import Collection from "../pages/Collection.jsx";
import { getDefaultVariant } from "../utils/listingHelpers.ts";

function renderWithMarketplaceProviders(
  ui: React.ReactElement,
  initialEntries: string[] = ["/"],
) {
  const client = createAppQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ProductProvider>
        <MarketplaceProvider>
          <WishlistProvider>
            <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
          </WishlistProvider>
        </MarketplaceProvider>
      </ProductProvider>
    </QueryClientProvider>,
  );
}

describe("TanStack Query + MSW UI integration", () => {
  it("renders Collection page via TanStack Query and MSW for descendant category slugs", async () => {
    renderWithMarketplaceProviders(
      <Routes>
        <Route path="/collections/:collection" element={<Collection />} />
      </Routes>,
      ["/collections/vehicles"],
    );

    await waitFor(() => {
      expect(
        screen.getByText("2022 Toyota Corolla Hybrid SE — Clean Title"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("3 products")).toBeInTheDocument();
  });

  it("renders ProductCard safely across all three fulfillmentType flows", () => {
    const apparel = SEED_LISTINGS.find((l) => l._id === "prod-001")!;
    const car = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
    const plumber = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

    renderWithMarketplaceProviders(
      <div>
        <ProductCard item={apparel} onQuickView={() => {}} />
        <ProductCard item={car} onQuickView={() => {}} />
        <ProductCard item={plumber} onQuickView={() => {}} />
      </div>,
    );

    expect(screen.getByText("Urban Tailored Bomber Jacket")).toBeInTheDocument();
    expect(screen.getByText("Contact Seller")).toBeInTheDocument();
    expect(screen.getByText("Book Service")).toBeInTheDocument();
  });

  it("renders schema-driven specifications in ProductInfoAccordions with units", () => {
    const phone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
    renderWithMarketplaceProviders(
      <ProductInfoAccordions
        product={phone}
        activeVariant={getDefaultVariant(phone)}
      />,
    );

    expect(screen.getByText("256 GB")).toBeInTheDocument();
    expect(screen.getByText("12 GB")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Dual SIM")).toBeInTheDocument();
  });
});
