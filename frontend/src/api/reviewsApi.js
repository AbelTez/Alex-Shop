import { SEED_PRODUCTS } from "../data/products.js";
import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";
import { hasPurchasedProduct } from "./ordersApi.js";

const SEED_REVIEWS = [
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

function loadReviews() {
  return readApiStorage(API_STORAGE_KEYS.REVIEWS, SEED_REVIEWS);
}

/**
 * Fetches approved reviews for a product sorted newest-first.
 */
export function getReviewsByProductId(productId, options = {}) {
  return simulateNetwork(() => {
    return loadReviews()
      .filter(
        (review) =>
          review.productId === productId && review.status === "approved",
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, options);
}

/**
 * Adds a product review. Requires a verified non-cancelled purchase on the product
 * and keeps aggregate rating/numReviews consistent on the product record.
 */
export async function addReview(productId, payload, options = {}) {
  const email = String(payload?.userEmail || "").trim().toLowerCase();
  const isVerified = await hasPurchasedProduct(email, productId, {
    delayMs: 0,
    signal: options.signal,
  });

  return simulateNetwork(() => {
    if (!payload?.rating || !payload?.comment?.trim()) {
      throw new ApiError(
        400,
        "Rating and review comment are required",
        "VALIDATION_ERROR",
      );
    }

    if (!isVerified) {
      throw new ApiError(
        403,
        "Only verified buyers who purchased this product can submit a review",
        "VERIFIED_PURCHASE_REQUIRED",
      );
    }

    const normalizedRating = Math.min(5, Math.max(1, Number(payload.rating)));
    const newReview = {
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
    writeApiStorage(API_STORAGE_KEYS.REVIEWS, reviews);

    // Update aggregate rating monotonically without wiping seeded baseline counts
    const products = readApiStorage(API_STORAGE_KEYS.PRODUCTS, SEED_PRODUCTS);
    const nextProducts = products.map((product) => {
      if (product._id !== productId) return product;
      const prevCount = Math.max(0, Number(product.numReviews) || 0);
      const prevAvg = Number(product.rating) || 0;
      const nextCount = prevCount + 1;
      const nextAvg = Number(
        ((prevAvg * prevCount + normalizedRating) / nextCount).toFixed(1),
      );
      return {
        ...product,
        rating: nextAvg,
        numReviews: nextCount,
      };
    });
    writeApiStorage(API_STORAGE_KEYS.PRODUCTS, nextProducts);

    return newReview;
  }, options);
}
