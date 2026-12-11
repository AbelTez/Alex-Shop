import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { SEED_LISTINGS } from "../../data/listings.ts";
import type { Listing } from "../../types/listing.ts";
import {
  applyMockDelay,
  normalizeListingRecord,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import { SEED_ORDERS, type OrderRecord } from "./ordersHandlers.ts";

export interface ReviewRecord {
  _id: string;
  productId: string;
  userName: string;
  userEmail: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: "approved" | "pending";
  createdAt: string;
}

const SEED_REVIEWS: ReviewRecord[] = [
  {
    _id: "rev-1",
    productId: "prod-001",
    userName: "Daniel K.",
    userEmail: "guest@example.com",
    rating: 5,
    title: "Tailored fit and solid weather protection",
    comment:
      "The matte shell fabric looks clean for commuting and blocks wind effortlessly. True to size on medium.",
    verifiedPurchase: true,
    status: "approved",
    createdAt: "2026-12-02T12:00:00.000Z",
  },
  {
    _id: "rev-2",
    productId: "prod-001",
    userName: "Maya R.",
    userEmail: "maya@example.com",
    rating: 4,
    title: "Great lining, slight boxy cut",
    comment:
      "Bought as a gift—super soft brushed interior and sturdy zipper hardware.",
    verifiedPurchase: false,
    status: "approved",
    createdAt: "2026-12-04T15:30:00.000Z",
  },
];

function loadReviews(): ReviewRecord[] {
  return readMockStore<ReviewRecord[]>(API_STORAGE_KEYS.REVIEWS, SEED_REVIEWS);
}

export const reviewsHandlers = [
  http.get("/api/listings/:id/reviews", async ({ params, request }) => {
    await applyMockDelay(request);
    const reviews = loadReviews()
      .filter(
        (review) =>
          review.productId === params.id && review.status === "approved",
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    return HttpResponse.json(reviews);
  }),

  http.post("/api/listings/:id/reviews", async ({ params, request }) => {
    await applyMockDelay(request);
    const productId = String(params.id || "");
    const payload = (await request.json()) as {
      userName?: string;
      userEmail?: string;
      rating?: number;
      title?: string;
      comment?: string;
    };

    const email = String(payload?.userEmail || "").trim().toLowerCase();
    const orders = readMockStore<OrderRecord[]>(
      API_STORAGE_KEYS.ORDERS,
      SEED_ORDERS,
    );
    const isVerified =
      Boolean(email) &&
      orders.some(
        (order) =>
          order.customerEmail?.toLowerCase() === email &&
          order.status !== "Cancelled" &&
          (order.orderItems || []).some((item) => item.productId === productId),
      );

    if (!payload?.rating || !payload?.comment?.trim()) {
      return HttpResponse.json(
        {
          message: "Rating and review comment are required",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    if (!isVerified) {
      return HttpResponse.json(
        {
          message:
            "Only verified buyers who purchased this product can submit a review",
          code: "VERIFIED_PURCHASE_REQUIRED",
        },
        { status: 403 },
      );
    }

    const normalizedRating = Math.min(5, Math.max(1, Number(payload.rating)));
    const newReview: ReviewRecord = {
      _id: `rev-${Date.now()}-${Math.floor(10 + Math.random() * 90)}`,
      productId,
      userName: payload.userName?.trim() || "Verified Shopper",
      userEmail: email,
      rating: normalizedRating,
      title: payload.title?.trim() || "Verified Review",
      comment: payload.comment.trim(),
      verifiedPurchase: true,
      status: "approved",
      createdAt: new Date().toISOString(),
    };

    const reviews = [newReview, ...loadReviews()];
    writeMockStore(API_STORAGE_KEYS.REVIEWS, reviews);

    const rawListings = readMockStore<unknown[]>(
      API_STORAGE_KEYS.LISTINGS,
      SEED_LISTINGS,
    );
    const listings: Listing[] = rawListings.map(normalizeListingRecord);
    const nextListings = listings.map((listing) => {
      if (listing._id !== productId) return listing;
      const prevCount = Math.max(0, Number(listing.numReviews) || 0);
      const prevAvg = Number(listing.rating) || 0;
      const nextCount = prevCount + 1;
      const nextAvg = Number(
        ((prevAvg * prevCount + normalizedRating) / nextCount).toFixed(1),
      );
      return {
        ...listing,
        rating: nextAvg,
        numReviews: nextCount,
      };
    });

    writeMockStore(API_STORAGE_KEYS.LISTINGS, nextListings);
    return HttpResponse.json(newReview, { status: 201 });
  }),
];
