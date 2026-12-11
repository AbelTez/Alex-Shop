import type { Listing } from "../types/listing.ts";

/**
 * Pure helper utilities for client-owned wishlist persistence and hydration.
 */

export const WISHLIST_STORAGE_KEY = "rabbit_client_wishlist_v1";

export interface WishlistEntry {
  productId: string;
  preferredColor: string;
  preferredSize: string;
  addedAt: string;
}

export interface HydratedWishlistEntry extends WishlistEntry {
  product: Listing | null;
  isUnavailable: boolean;
}

export interface WishlistPrefs {
  preferredColor?: string;
  preferredSize?: string;
}

/**
 * Hydrates stored wishlist entries against the live published listing catalog.
 * Marks unpublished or deleted entries as unavailable so users can safely remove them.
 */
export function hydrateWishlistEntries(
  entries: WishlistEntry[] = [],
  publishedListings: Listing[] = [],
  isCatalogLoaded = true,
): HydratedWishlistEntry[] {
  if (!Array.isArray(entries)) return [];
  if (!isCatalogLoaded) return [];

  return entries.map((entry) => {
    const listing = publishedListings.find(
      (item) => item._id === entry.productId,
    );

    if (!listing) {
      return {
        ...entry,
        product: null,
        isUnavailable: true,
      };
    }

    return {
      ...entry,
      product: listing,
      isUnavailable: false,
    };
  });
}

/** Toggles a listing inside a stored wishlist array cleanly without duplicates. */
export function toggleWishlistEntry(
  entries: WishlistEntry[] = [],
  listingId: string,
  prefs: WishlistPrefs = {},
): { entries: WishlistEntry[]; added: boolean } {
  if (!listingId) return { entries, added: false };

  const exists = entries.some((entry) => entry.productId === listingId);
  if (exists) {
    return {
      entries: entries.filter((entry) => entry.productId !== listingId),
      added: false,
    };
  }

  const nextEntry: WishlistEntry = {
    productId: listingId,
    preferredColor: prefs.preferredColor || "",
    preferredSize: prefs.preferredSize || "",
    addedAt: new Date().toISOString(),
  };

  return {
    entries: [nextEntry, ...entries],
    added: true,
  };
}
