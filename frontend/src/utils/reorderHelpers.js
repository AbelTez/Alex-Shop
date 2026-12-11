import { findVariant } from "./productHelpers.js";

/**
 * Adds all still-available variant items from a past order back into the cart.
 * Returns counts of added and skipped items so callers can notify the user cleanly.
 */
export function reorderOrderItems(order, publishedProducts = [], addItem) {
  const skippedItems = [];
  let addedCount = 0;

  for (const item of order?.orderItems || []) {
    const product = publishedProducts.find((p) => p._id === item.productId);
    if (!product) {
      skippedItems.push({ name: item.name, reason: "No longer available" });
      continue;
    }

    const variant = findVariant(product, item.color, item.size);
    if (!variant || variant.stock <= 0) {
      skippedItems.push({
        name: `${item.name} (${item.color}/${item.size})`,
        reason: "Out of stock",
      });
      continue;
    }

    const qtyToAdd = Math.min(Math.max(1, Number(item.quantity) || 1), variant.stock);
    const res = addItem(product, variant, qtyToAdd);
    if (res?.ok) {
      addedCount += res.addedQuantity;
    } else {
      skippedItems.push({
        name: `${item.name} (${item.color}/${item.size})`,
        reason: "Cart already at max stock",
      });
    }
  }

  return { addedCount, skippedItems };
}
