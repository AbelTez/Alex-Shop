import { SEED_PRODUCTS } from "../data/products.js";
import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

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

export function getReviewsByProductId(productId, options = {}) {
  return simulateNetwork(() => {
    return loadReviews()
      .filter((review) => review.productId === productId && review.status === "approved")
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, options);
}

export function addReview(productId, payload, options = {}) {
  return simulateNetwork(() => {
    if (!payload?.rating || !payload?.comment?.trim()) {
      throw new ApiError(400, "Rating and review comment are required", "VALIDATION_ERROR");
    }

    const orders = readApiStorage(API_STORAGE_KEYS.ORDERS, []);
    const email = String(payload.userEmail || "").toLowerCase();
    const verifiedPurchase = Boolean(
      email &&
        orders.some(
          (order) =>
            order.customerEmail?.toLowerCase() === email &&
            order.orderItems?.some((item) => item.productId === productId),
        ),
    );

    const newReview = {
      _id: `rev-${Date.now()}`,
      productId,
      userName: payload.userName || "Shopper",
      userEmail: email,
      rating: Math.min(5, Math.max(1, Number(payload.rating))),
      title: payload.title?.trim() || "Customer Review",
      comment: payload.comment.trim(),
      verifiedPurchase,
      status: "approved",
      createdAt: new Date().toISOString(),
    };

    const reviews = [newReview, ...loadReviews()];
    writeApiStorage(API_STORAGE_KEYS.REVIEWS, reviews);

    // Sync aggregate rating & count on product record
    const productReviews = reviews.filter(
      (item) => item.productId === productId && item.status === "approved",
    );
    const avgRating =
      productReviews.reduce((sum, item) => sum + item.rating, 0) /
      productReviews.length;

    const products = readApiStorage(API_STORAGE_KEYS.PRODUCTS, SEED_PRODUCTS);
    const nextProducts = products.map((product) =>
      product._id === productId
        ? {
            ...product,
            rating: Number(avgRating.toFixed(1)),
            numReviews: productReviews.length,
          }
        : product,
    );
    writeApiStorage(API_STORAGE_KEYS.PRODUCTS, nextProducts);

    return newReview;
  }, options);
}
