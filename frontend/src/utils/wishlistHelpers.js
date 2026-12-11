/**
 * Pure helper utilities for client-owned wishlist persistence and hydration.
 */

export const WISHLIST_STORAGE_KEY = "rabbit_client_wishlist_v1";

/**
 * Hydrates stored wishlist entries against the live published product catalog.
 * Marks unpublished or deleted entries as unavailable so users can safely remove them.
 * @param {Array<object>} entries
 * @param {Array<object>} publishedProducts
 * @param {boolean} [isCatalogLoaded]
 * @returns {Array<object>}
 */
export function hydrateWishlistEntries(
  entries = [],
  publishedProducts = [],
  isCatalogLoaded = true,
) {
  if (!Array.isArray(entries)) return [];
  if (!isCatalogLoaded) return [];

  return entries.map((entry) => {
    const product = publishedProducts.find(
      (item) => item._id === entry.productId,
    );

    if (!product) {
      return {
        ...entry,
        product: null,
        isUnavailable: true,
      };
    }

    return {
      ...entry,
      product,
      isUnavailable: false,
    };
  });
}

/**
 * Toggles a product inside a stored wishlist array cleanly without duplicates.
 * @param {Array<object>} entries
 * @param {string} productId
 * @param {{preferredColor?: string, preferredSize?: string}} [prefs]
 * @returns {{entries: Array<object>, added: boolean}}
 */
export function toggleWishlistEntry(entries = [], productId, prefs = {}) {
  if (!productId) return { entries, added: false };

  const exists = entries.some((entry) => entry.productId === productId);
  if (exists) {
    return {
      entries: entries.filter((entry) => entry.productId !== productId),
      added: false,
    };
  }

  const nextEntry = {
    productId,
    preferredColor: prefs.preferredColor || "",
    preferredSize: prefs.preferredSize || "",
    addedAt: new Date().toISOString(),
  };

  return {
    entries: [nextEntry, ...entries],
    added: true,
  };
}
