import { describe, expect, it } from "vitest";
import { validateCoupon } from "../api/couponsApi.ts";
import {
  createListing,
  getListingById,
  getListings,
} from "../api/listingsApi.ts";
import { cancelOrder, createOrder } from "../api/ordersApi.ts";
import { addReview } from "../api/reviewsApi.ts";
import { SEED_LISTINGS } from "../data/listings.ts";
import { isBuyNowListing } from "../types/listing.ts";

describe("MSW REST API transport", () => {
  it("queries paginated listings with disjunctive facets and excludes drafts by default", async () => {
    const allRes = await getListings({ collection: "all", limit: 12, page: 1 });
    expect(allRes.total).toBe(SEED_LISTINGS.length);
    expect(allRes.items).toHaveLength(12);
    expect(allRes.totalPages).toBe(Math.ceil(SEED_LISTINGS.length / 12));

    const womenRes = await getListings({ collection: "women" });
    expect(womenRes.total).toBe(9);
    expect(womenRes.facets.gender.Women).toBe(9);

    const phoneRes = await getListings({ collection: "electronics" });
    expect(phoneRes.items.map((l) => l._id)).toEqual([
      "lst-phone-001",
      "lst-phone-002",
      "lst-phone-003",
    ]);

    const carRes = await getListings({
      collection: "cars",
      attributes: { transmission: "Automatic" },
    });
    expect(carRes.items.map((l) => l._id)).toEqual([
      "lst-car-001",
      "lst-car-003",
    ]);
    expect(carRes.facets.dynamicAttributes?.transmission?.Automatic).toBe(2);

    const boleCars = await getListings({
      collection: "cars",
      location: "bole",
    });
    expect(boleCars.items.map((l) => l._id)).toEqual(["lst-car-003"]);
  });

  it("hides newly created draft listings until includeDrafts=true", async () => {
    const created = await createListing({
      name: "Bole Road Concept Coat",
      categoryId: "top-wear",
      category: "Top Wear",
      brand: "Studio Addis",
      variants: [
        {
          sku: "SA-COAT-BLK-M",
          color: "Black",
          size: "M",
          price: 210,
          stock: 4,
          images: [{ url: "https://example.com/coat.jpg", altText: "Coat" }],
        },
      ],
    });
    expect(created.status).toBe("draft");

    await expect(getListingById(created._id)).rejects.toMatchObject({
      status: 404,
    });
    const draftView = await getListingById(created._id, {
      includeDrafts: true,
    });
    expect(draftView.name).toBe("Bole Road Concept Coat");
  });

  it("validates coupons and rejects ineligible minimums", async () => {
    const welcome = await validateCoupon("welcome10", 100);
    expect(welcome.discountAmount).toBe(10);

    await expect(validateCoupon("SAVE20", 80)).rejects.toMatchObject({
      status: 400,
    });
    await expect(validateCoupon("NOPE99", 100)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("atomically decrements stock on order creation and restores on cancel", async () => {
    const before = await getListingById("prod-001");
    expect(isBuyNowListing(before)).toBe(true);
    const initialStock = isBuyNowListing(before)
      ? before.variants.find((v) => v.sku === "UT-BMB-BLK-M")!.stock
      : 0;

    const order = await createOrder({
      customerEmail: "buyer@example.com",
      paymentMethod: "Card",
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Abebe",
        lastName: "Bikila",
        address: "Bole Medhanialem",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
      },
      orderItems: [
        {
          productId: "prod-001",
          sku: "UT-BMB-BLK-M",
          name: "Urban Tailored Bomber Jacket",
          size: "M",
          color: "Black",
          quantity: 2,
          price: 120,
          image: "https://example.com/img.jpg",
        },
      ],
      subtotal: 240,
      discount: 0,
      shippingCost: 0,
      tax: 36,
      totalPrice: 276,
    });

    const afterPlace = await getListingById("prod-001");
    const decremented = isBuyNowListing(afterPlace)
      ? afterPlace.variants.find((v) => v.sku === "UT-BMB-BLK-M")!.stock
      : 0;
    expect(decremented).toBe(initialStock - 2);

    await cancelOrder(order._id, "Test rollback");
    const afterCancel = await getListingById("prod-001");
    const restored = isBuyNowListing(afterCancel)
      ? afterCancel.variants.find((v) => v.sku === "UT-BMB-BLK-M")!.stock
      : 0;
    expect(restored).toBe(initialStock);
  });

  it("enforces verified-purchase guard before publishing a review", async () => {
    await expect(
      addReview("prod-001", {
        userName: "Unverified",
        userEmail: "nobody@example.com",
        rating: 5,
        comment: "Looks nice",
      }),
    ).rejects.toMatchObject({ status: 403 });

    const created = await addReview("prod-001", {
      userName: "Guest Shopper",
      userEmail: "guest@example.com",
      rating: 5,
      title: "Great",
      comment: "Fits true to size.",
    });
    expect(created.verifiedPurchase).toBe(true);
  });
});
