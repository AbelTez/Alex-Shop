/**
 * Pure helper utilities for tracking recently viewed product IDs in localStorage.
 */

export const RECENTLY_VIEWED_STORAGE_KEY = "rabbit_client_recently_viewed_v1";
export const RECENTLY_VIEWED_EVENT = "rabbit:recently-viewed-updated";
export const MAX_RECENTLY_VIEWED = 8;

/**
 * Prepends a productId to the front of the history list, deduplicating and capping length.
 * @param {Array<string>} ids
 * @param {string} productId
 * @param {number} [maxItems]
 * @returns {Array<string>}
 */
export function pushRecentlyViewedId(
  ids = [],
  productId,
  maxItems = MAX_RECENTLY_VIEWED,
) {
  if (!productId) return Array.isArray(ids) ? ids : [];
  const clean = Array.isArray(ids) ? ids : [];
  return [productId, ...clean.filter((id) => id !== productId)].slice(
    0,
    maxItems,
  );
}

export function readRecentlyViewedIds() {
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordProductView(productId) {
  if (!productId) return;
  try {
    const nextIds = pushRecentlyViewedId(readRecentlyViewedIds(), productId);
    window.localStorage.setItem(
      RECENTLY_VIEWED_STORAGE_KEY,
      JSON.stringify(nextIds),
    );
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT));
    });
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}
