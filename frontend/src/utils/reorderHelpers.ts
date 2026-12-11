import type { Listing, ListingVariant } from "../types/listing.ts";
import { findVariant } from "./listingHelpers.ts";

export interface ReorderOrderItemInput {
  productId: string;
  name: string;
  color: string;
  size: string;
  quantity: number;
}

export interface ReorderOrderInput {
  orderItems?: ReorderOrderItemInput[];
}

export interface ReorderResult {
  addedCount: number;
  skippedItems: Array<{ name: string; reason: string }>;
}

/**
 * Adds all still-available variant items from a past order back into the cart.
 * Returns counts of added and skipped items so callers can notify the user cleanly.
 */
export function reorderOrderItems(
  order: ReorderOrderInput | null | undefined,
  publishedListings: Listing[] = [],
  addItem: (
    listing: Listing,
    variant: ListingVariant,
    quantity: number,
  ) => { ok?: boolean; addedQuantity?: number } | undefined,
): ReorderResult {
  const skippedItems: Array<{ name: string; reason: string }> = [];
  let addedCount = 0;

  for (const item of order?.orderItems || []) {
    const listing = publishedListings.find((p) => p._id === item.productId);
    if (!listing) {
      skippedItems.push({ name: item.name, reason: "No longer available" });
      continue;
    }

    const variant = findVariant(listing, item.color, item.size);
    if (!variant || variant.stock <= 0) {
      skippedItems.push({
        name: `${item.name} (${item.color}/${item.size})`,
        reason: "Out of stock",
      });
      continue;
    }

    const qtyToAdd = Math.min(Math.max(1, Number(item.quantity) || 1), variant.stock);
    const res = addItem(listing, variant, qtyToAdd);
    if (res?.ok) {
      addedCount += res.addedQuantity || 0;
    } else {
      skippedItems.push({
        name: `${item.name} (${item.color}/${item.size})`,
        reason: "Cart already at max stock",
      });
    }
  }

  return { addedCount, skippedItems };
}
