import { describe, expect, it } from "vitest";
import { SEED_LISTINGS } from "../data/listings.ts";
import {
  isBookingListing,
  isBuyNowListing,
  isContactSellerListing,
  type BuyNowListing,
} from "../types/listing.ts";
import {
  buildCartLineItem,
  computeCartTotals,
  hydrateCartItems,
  mergeCartItem,
} from "../utils/cartHelpers.ts";
import { calculateCheckoutSummary } from "../utils/checkoutHelpers.ts";
import {
  canAddToCart,
  getDefaultVariant,
  getListingPriceRange,
  getListingTotalStock,
  matchesCollectionSlug,
  matchesGender,
} from "../utils/listingHelpers.ts";

describe("Discriminated listing helpers and cart calculations", () => {
  const apparel = SEED_LISTINGS.find((l) => l._id === "prod-001") as BuyNowListing;
  const phone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
  const car = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
  const plumber = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

  it("discriminates transaction flows cleanly and respects cart eligibility", () => {
    expect(isBuyNowListing(apparel)).toBe(true);
    expect(isBuyNowListing(phone)).toBe(true);
    expect(isContactSellerListing(car)).toBe(true);
    expect(isBookingListing(plumber)).toBe(true);

    expect(canAddToCart(apparel)).toBe(true);
    expect(canAddToCart(car)).toBe(false);
    expect(canAddToCart(plumber)).toBe(false);

    expect(getListingPriceRange(car).price).toBe(26500);
    expect(getListingPriceRange(plumber).price).toBe(35);
    expect(getListingTotalStock(car)).toBe(1);
    expect(getListingTotalStock(plumber)).toBe(3);
  });

  it("matches descendant taxonomy slugs and unified Unisex gender filters", () => {
    expect(matchesGender("Unisex", "Women")).toBe(true);
    expect(matchesGender("Unisex", "Men")).toBe(true);
    expect(matchesCollectionSlug(apparel, "fashion")).toBe(true);
    expect(matchesCollectionSlug(phone, "electronics")).toBe(true);
    expect(matchesCollectionSlug(car, "vehicles")).toBe(true);
    expect(matchesCollectionSlug(plumber, "services")).toBe(true);
  });

  it("merges variants by SKU, clamps stock, and excludes sold-out lines from totals", () => {
    const blackM = apparel.variants.find((v) => v.sku === "UT-BMB-BLK-M")!;
    const added = mergeCartItem([], apparel, blackM, 2);
    expect(added.addedQuantity).toBe(2);
    expect(added.items[0].sku).toBe("UT-BMB-BLK-M");

    const clamped = mergeCartItem(added.items, apparel, blackM, 99);
    expect(clamped.clamped).toBe(true);
    expect(clamped.items[0].quantity).toBe(blackM.stock);

    // Drop variant stock to zero in simulated catalog update
    const depletedCatalog = SEED_LISTINGS.map((item) =>
      item._id === apparel._id && isBuyNowListing(item)
        ? {
            ...item,
            variants: item.variants.map((v) =>
              v.sku === "UT-BMB-BLK-M" ? { ...v, stock: 0 } : v,
            ),
          }
        : item,
    );

    const hydrated = hydrateCartItems(
      [buildCartLineItem(apparel, blackM, 2)],
      depletedCatalog,
      true,
    );
    expect(hydrated[0].isUnavailable).toBe(true);
    const totals = computeCartTotals(hydrated, null);
    expect(totals.hasUnavailableItems).toBe(true);
    expect(totals.subtotal).toBe(0);
    expect(totals.total).toBe(0);
  });

  it("computes destination tax and free shipping accurately", () => {
    const defaultVariant = getDefaultVariant(apparel)!;
    const item = buildCartLineItem(apparel, defaultVariant, 1); // $120 -> free domestic shipping
    const summary = calculateCheckoutSummary({
      items: [item],
      shippingMethodId: "standard",
      country: "United States",
    });
    expect(summary.shippingCost).toBe(0);
    expect(summary.tax).toBe(9.6);
    expect(summary.total).toBe(129.6);
  });
});
