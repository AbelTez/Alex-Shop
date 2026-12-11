/**
 * Minimal e-commerce analytics layer.
 *
 * Events use the GA4 / Google Enhanced Ecommerce names so wiring a real
 * provider later is a matter of replacing `dispatch` — every call site already
 * sends the right event name and payload shape.
 *
 * Until then events are pushed to `window.dataLayer` (which GTM reads directly)
 * and mirrored to the console in dev.
 */

import { hasAnalyticsConsent } from "./consent";

const IS_DEV = import.meta.env?.DEV ?? false;

function dispatch(eventName, payload) {
  try {
    // Optional analytics storage is gated on cookie consent.
    if (!hasAnalyticsConsent()) {
      if (IS_DEV) {
        console.debug(`[analytics] suppressed (no consent): ${eventName}`);
      }
      return;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...payload });

    if (IS_DEV) {
      console.debug(`[analytics] ${eventName}`, payload);
    }
  } catch {
    // Analytics must never break a user flow.
  }
}

/** Maps a product + variant into the GA4 `items` entry shape. */
function toAnalyticsItem({
  productId,
  name,
  brand,
  category,
  variant = "",
  price = 0,
  quantity = 1,
}) {
  return {
    item_id: productId,
    item_name: name,
    item_brand: brand || undefined,
    item_category: category || undefined,
    item_variant: variant || undefined,
    price: Number(price) || 0,
    quantity: Number(quantity) || 1,
  };
}

export const analytics = {
  viewItem(product, variant = null) {
    if (!product) return;
    dispatch("view_item", {
      currency: "USD",
      value: Number(variant?.price ?? 0),
      items: [
        toAnalyticsItem({
          productId: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          variant: variant ? `${variant.color} / ${variant.size}` : "",
          price: variant?.price ?? 0,
        }),
      ],
    });
  },

  viewItemList(listName, products = []) {
    dispatch("view_item_list", {
      item_list_name: listName,
      items: products.slice(0, 20).map((product) =>
        toAnalyticsItem({
          productId: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
        }),
      ),
    });
  },

  addToCart(product, variant, quantity = 1) {
    if (!product || !variant) return;
    dispatch("add_to_cart", {
      currency: "USD",
      value: Number(variant.price) * quantity,
      items: [
        toAnalyticsItem({
          productId: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          variant: `${variant.color} / ${variant.size}`,
          price: variant.price,
          quantity,
        }),
      ],
    });
  },

  removeFromCart(item) {
    if (!item) return;
    dispatch("remove_from_cart", {
      currency: "USD",
      value: Number(item.price) * Number(item.quantity || 1),
      items: [
        toAnalyticsItem({
          productId: item.productId,
          name: item.name,
          variant: `${item.color} / ${item.size}`,
          price: item.price,
          quantity: item.quantity,
        }),
      ],
    });
  },

  addToWishlist(product) {
    if (!product) return;
    dispatch("add_to_wishlist", {
      items: [
        toAnalyticsItem({
          productId: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
        }),
      ],
    });
  },

  viewCart(items = [], value = 0) {
    dispatch("view_cart", {
      currency: "USD",
      value: Number(value) || 0,
      items: items.map((item) =>
        toAnalyticsItem({
          productId: item.productId,
          name: item.name,
          variant: `${item.color} / ${item.size}`,
          price: item.price,
          quantity: item.quantity,
        }),
      ),
    });
  },

  beginCheckout(items = [], value = 0) {
    dispatch("begin_checkout", {
      currency: "USD",
      value: Number(value) || 0,
      items: items.map((item) =>
        toAnalyticsItem({
          productId: item.productId,
          name: item.name,
          variant: `${item.color} / ${item.size}`,
          price: item.price,
          quantity: item.quantity,
        }),
      ),
    });
  },

  purchase(order) {
    if (!order) return;
    dispatch("purchase", {
      transaction_id: order._id,
      currency: "USD",
      value: Number(order.totalPrice) || 0,
      tax: Number(order.tax) || 0,
      shipping: Number(order.shippingCost) || 0,
      coupon: order.appliedCoupon?.code || undefined,
      items: (order.orderItems || []).map((item) =>
        toAnalyticsItem({
          productId: item.productId,
          name: item.name,
          variant: `${item.color} / ${item.size}`,
          price: item.price,
          quantity: item.quantity,
        }),
      ),
    });
  },

  search(searchTerm, resultCount = 0) {
    dispatch("search", {
      search_term: String(searchTerm || ""),
      result_count: Number(resultCount) || 0,
    });
  },

  newsletterSignup(email) {
    dispatch("generate_lead", { method: "newsletter", has_email: Boolean(email) });
  },
};
