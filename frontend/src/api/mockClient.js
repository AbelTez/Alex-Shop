/**
 * Simulated async API transport and localStorage persistence for server-owned state.
 * Replacing this folder with real fetch/axios calls swaps the backend without touching UI state.
 */

export const API_STORAGE_KEYS = {
  PRODUCTS: "rabbit_api_products_v1",
  INVENTORY_LOGS: "rabbit_api_inventory_logs_v1",
  RESTOCK_ALERTS: "rabbit_api_restock_alerts_v1",
  ORDERS: "rabbit_api_orders_v1",
  USERS: "rabbit_api_users_v1",
  AUTH_SESSION: "rabbit_api_session_v1",
  COUPONS: "rabbit_api_coupons_v1",
  REVIEWS: "rabbit_api_reviews_v1",
  NEWSLETTER: "rabbit_api_newsletter_v1",
  CONTACT_MESSAGES: "rabbit_api_contact_messages_v1",
};

export const STORAGE_SYNC_EVENT = "rabbit:api-storage-updated";

export class ApiError extends Error {
  /**
   * @param {number} status
   * @param {string} message
   * @param {string} [code]
   */
  constructor(status, message, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Produces an isolated copy so callers cannot mutate cached storage references.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function cloneData(value) {
  if (value === undefined || value === null) return value;
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

/**
 * Reads a server-owned collection from localStorage, lazily initializing from seed data.
 * @template T
 * @param {string} key
 * @param {T} seedValue
 * @returns {T}
 */
export function readApiStorage(key, seedValue) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      const initial = cloneData(seedValue);
      window.localStorage.setItem(key, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return cloneData(seedValue);
  }
}

/**
 * Persists a server-owned collection and broadcasts an in-tab sync event.
 * @template T
 * @param {string} key
 * @param {T} value
 * @returns {T}
 */
export function writeApiStorage(key, value) {
  const snapshot = cloneData(value);
  try {
    window.localStorage.setItem(key, JSON.stringify(snapshot));
    window.dispatchEvent(
      new CustomEvent(STORAGE_SYNC_EVENT, { detail: { key } }),
    );
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
  return snapshot;
}

/**
 * Executes a handler after a realistic network delay and supports AbortSignal cancellation.
 * @template T
 * @param {() => T | Promise<T>} handler
 * @param {{ delayMs?: number, signal?: AbortSignal }} [options]
 * @returns {Promise<T>}
 */
export function simulateNetwork(handler, { delayMs = 200, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Request aborted", "AbortError"));
      return;
    }

    const onAbort = () => {
      window.clearTimeout(timerId);
      reject(new DOMException("Request aborted", "AbortError"));
    };

    const timerId = window.setTimeout(async () => {
      if (signal) {
        signal.removeEventListener("abort", onAbort);
      }
      try {
        const result = await handler();
        resolve(cloneData(result));
      } catch (err) {
        reject(err);
      }
    }, delayMs);

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}
