import { findVariant } from "./productHelpers.js";

/**
 * Pure cart calculation and hydration helpers for client-owned cart state.
 */

export const CART_STORAGE_KEY = "rabbit_client_cart_v1";
export const FREE_SHIPPING_THRESHOLD = 100;
export const STANDARD_SHIPPING_COST = 10;

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";

/**
 * Normalizes a product + selected variant into a cart line item keyed by SKU.
 * @param {object} product
 * @param {object} variant
 * @param {number} quantity
 * @returns {object}
 */
export function buildCartLineItem(product, variant, quantity = 1) {
  const safeMaxStock = Math.max(0, Number(variant?.stock) || 0);
  const clampedQuantity = Math.max(
    1,
    Math.min(Number(quantity) || 1, safeMaxStock || 1),
  );

  return {
    sku: variant.sku,
    productId: product._id,
    slug: product.slug || product._id,
    name: product.name,
    brand: product.brand || "",
    color: variant.color,
    size: variant.size,
    price: Number(variant.price) || 0,
    originalPrice: variant.originalPrice ? Number(variant.originalPrice) : null,
    maxStock: safeMaxStock,
    image: variant.images?.[0]?.url || FALLBACK_IMAGE,
    quantity: clampedQuantity,
    isUnavailable: safeMaxStock === 0,
    unavailableReason: safeMaxStock === 0 ? "Sold out" : "",
  };
}

/**
 * Hydrates stored cart lines against the live published catalog.
 * Marks sold-out, deleted, or unpublished items as `isUnavailable: true` with `maxStock: 0`
 * so they cannot be billed or checked out while preserving the line for removal.
 * @param {Array<object>} storedItems
 * @param {Array<object>} publishedProducts
 * @param {boolean} [isCatalogLoaded]
 * @returns {Array<object>}
 */
export function hydrateCartItems(
  storedItems = [],
  publishedProducts = [],
  isCatalogLoaded = true,
) {
  if (!Array.isArray(storedItems)) return [];
  if (!isCatalogLoaded) {
    return storedItems.map((item) => ({
      ...item,
      isUnavailable: Boolean(item.isUnavailable),
      unavailableReason: item.unavailableReason || "",
    }));
  }

  return storedItems.map((item) => {
    const product = publishedProducts.find((p) => p._id === item.productId);
    if (!product) {
      return {
        ...item,
        maxStock: 0,
        isUnavailable: true,
        unavailableReason: "No longer available",
      };
    }

    const variant = findVariant(product, item.color, item.size);
    if (!variant) {
      return {
        ...item,
        name: product.name,
        maxStock: 0,
        isUnavailable: true,
        unavailableReason: "Variant no longer available",
      };
    }

    const liveStock = Math.max(0, Number(variant.stock) || 0);
    const livePrice = Number(variant.price) || 0;
    const liveOriginalPrice = variant.originalPrice
      ? Number(variant.originalPrice)
      : null;
    const liveImage = variant.images?.[0]?.url || item.image || FALLBACK_IMAGE;

    if (liveStock === 0) {
      return {
        ...item,
        name: product.name,
        price: livePrice,
        originalPrice: liveOriginalPrice,
        maxStock: 0,
        image: liveImage,
        isUnavailable: true,
        unavailableReason: "Sold out",
      };
    }

    return {
      ...item,
      name: product.name,
      price: livePrice,
      originalPrice: liveOriginalPrice,
      maxStock: liveStock,
      image: liveImage,
      quantity: Math.max(1, Math.min(Number(item.quantity) || 1, liveStock)),
      isUnavailable: false,
      unavailableReason: "",
    };
  });
}

/**
 * Computes billable totals, post-discount free shipping progress, and unavailable counts.
 * Unavailable/sold-out items are excluded from billable totals and flagged via `hasUnavailableItems`.
 * @param {Array<object>} items
 * @param {object|null} appliedCoupon
 */
export function computeCartTotals(items = [], appliedCoupon = null) {
  const safeItems = Array.isArray(items) ? items : [];
  const billableItems = safeItems.filter(
    (item) => !item?.isUnavailable && Number(item?.maxStock ?? 1) > 0,
  );
  const unavailableCount = safeItems.length - billableItems.length;
  const hasUnavailableItems = unavailableCount > 0;

  const itemCount = billableItems.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0),
    0,
  );
  const totalQuantityCount = safeItems.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0),
    0,
  );

  const rawSubtotal = billableItems.reduce(
    (sum, item) =>
      sum + (Number(item.price) || 0) * Math.max(0, Number(item.quantity) || 0),
    0,
  );
  const subtotal = Number(rawSubtotal.toFixed(2));

  let discountAmount = 0;
  let couponEligible = false;

  if (appliedCoupon && subtotal > 0) {
    const minSubtotal = Number(appliedCoupon.minSubtotal) || 0;
    if (subtotal >= minSubtotal) {
      couponEligible = true;
      if (appliedCoupon.type === "percent") {
        discountAmount = Number(
          ((subtotal * Number(appliedCoupon.value || 0)) / 100).toFixed(2),
        );
      } else if (appliedCoupon.type === "fixed") {
        discountAmount = Number(
          Math.min(subtotal, Number(appliedCoupon.value || 0)).toFixed(2),
        );
      }
    }
  }

  // Free shipping threshold evaluated on post-discount subtotal (standard retail default)
  const discountedSubtotal = Number(
    Math.max(0, subtotal - discountAmount).toFixed(2),
  );
  const qualifiesForThreshold =
    billableItems.length > 0 && discountedSubtotal >= FREE_SHIPPING_THRESHOLD;
  const hasFreeShippingCoupon =
    couponEligible && appliedCoupon?.type === "free_shipping";
  const isFreeShipping =
    billableItems.length === 0 || qualifiesForThreshold || hasFreeShippingCoupon;

  const shippingCost = isFreeShipping ? 0 : STANDARD_SHIPPING_COST;
  const amountToFreeShipping =
    billableItems.length === 0 || qualifiesForThreshold || hasFreeShippingCoupon
      ? 0
      : Number(
          Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal).toFixed(2),
        );

  const freeShippingProgress =
    hasFreeShippingCoupon || qualifiesForThreshold
      ? 100
      : Math.min(
          100,
          Math.round((discountedSubtotal / FREE_SHIPPING_THRESHOLD) * 100),
        );

  const total = Number((discountedSubtotal + shippingCost).toFixed(2));

  return {
    itemCount,
    totalQuantityCount,
    unavailableCount,
    hasUnavailableItems,
    subtotal,
    discountAmount,
    discountedSubtotal,
    couponEligible,
    isFreeShipping,
    shippingCost,
    amountToFreeShipping,
    freeShippingProgress,
    total,
  };
}

/**
 * Adds or merges a variant SKU into an existing cart item array while enforcing max stock.
 * @param {Array<object>} items
 * @param {object} product
 * @param {object} variant
 * @param {number} quantity
 * @returns {{items: Array<object>, addedQuantity: number, clamped: boolean}}
 */
export function mergeCartItem(items, product, variant, quantity = 1) {
  const maxStock = Math.max(0, Number(variant?.stock) || 0);
  if (maxStock <= 0) {
    return { items, addedQuantity: 0, clamped: true };
  }

  const requested = Math.max(1, Number(quantity) || 1);
  const existingIndex = items.findIndex((item) => item.sku === variant.sku);

  if (existingIndex === -1) {
    const newItem = buildCartLineItem(product, variant, requested);
    return {
      items: [...items, newItem],
      addedQuantity: newItem.quantity,
      clamped: requested > maxStock,
    };
  }

  const existing = items[existingIndex];
  const combined = existing.quantity + requested;
  const nextQuantity = Math.min(combined, maxStock);
  const addedQuantity = Math.max(0, nextQuantity - existing.quantity);

  const nextItems = [...items];
  nextItems[existingIndex] = {
    ...existing,
    price: Number(variant.price) || existing.price,
    originalPrice: variant.originalPrice
      ? Number(variant.originalPrice)
      : existing.originalPrice,
    maxStock,
    image: variant.images?.[0]?.url || existing.image,
    quantity: nextQuantity,
    isUnavailable: false,
    unavailableReason: "",
  };

  return {
    items: nextItems,
    addedQuantity,
    clamped: combined > maxStock,
  };
}
