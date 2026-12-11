import {
  API_STORAGE_KEYS,
  MARKETPLACE_SYNC_CHANNEL,
  STORAGE_SYNC_EVENT,
} from "../api/client.ts";
import { getCategoryById } from "../data/taxonomy.ts";
import { RABBIT_FLAGSHIP_SELLER } from "../data/listings.ts";
import type { Listing } from "../types/listing.ts";

const memoryStore = new Map<string, string>();
let broadcastChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (broadcastChannel) return broadcastChannel;
  if (typeof BroadcastChannel !== "undefined") {
    broadcastChannel = new BroadcastChannel(MARKETPLACE_SYNC_CHANNEL);
  }
  return broadcastChannel;
}

export function cloneData<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (typeof structuredClone === "function") {
    return structuredClone(data);
  }
  return JSON.parse(JSON.stringify(data)) as T;
}

export function readMockStore<T>(key: string, fallbackValue: T): T {
  try {
    const raw =
      typeof window !== "undefined" && window.localStorage
        ? window.localStorage.getItem(key)
        : memoryStore.get(key) ?? null;

    if (raw === null) {
      return cloneData(fallbackValue);
    }
    return JSON.parse(raw) as T;
  } catch {
    return cloneData(fallbackValue);
  }
}

export function notifyStoreChanged(key: string): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(STORAGE_SYNC_EVENT, { detail: { key } }),
    );
  }
  try {
    getBroadcastChannel()?.postMessage({ key });
  } catch {
    // Ignore channel errors in restricted environments.
  }
}

export function writeMockStore<T>(key: string, value: T): T {
  const serialized = JSON.stringify(value);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (value === null || value === undefined) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, serialized);
      }
    }
  } catch {
    // Ignore quota errors in restricted environments.
  }

  if (value === null || value === undefined) {
    memoryStore.delete(key);
  } else {
    memoryStore.set(key, serialized);
  }

  notifyStoreChanged(key);
  return value;
}

/** Clears all API mock keys cleanly (used between unit/integration tests). */
export function resetMockStore(): void {
  memoryStore.clear();
  if (typeof window !== "undefined" && window.localStorage) {
    for (const key of Object.values(API_STORAGE_KEYS)) {
      window.localStorage.removeItem(key);
    }
  }
}

/**
 * Ensures any legacy Phase 0 product stored in `localStorage` hydrates safely into
 * the discriminated `Listing` shape without breaking downstream helpers.
 */
export function normalizeListingRecord(raw: unknown): Listing {
  const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const categoryLabel = String(item.category || "Top Wear");
  const matchedNode = getCategoryById(
    String(item.categoryId || categoryLabel),
  );
  const fulfillmentType =
    item.fulfillmentType === "contact_seller" ||
    item.fulfillmentType === "booking" ||
    item.fulfillmentType === "buy_now"
      ? item.fulfillmentType
      : matchedNode?.defaultFulfillmentType || "buy_now";

  const existingAttributes =
    item.attributes && typeof item.attributes === "object"
      ? (item.attributes as Record<string, unknown>)
      : {};

  const mergedAttributes: Record<string, string | number | boolean | string[]> = {
    ...(existingAttributes as Record<string, string | number | boolean | string[]>),
    ...(typeof item.gender === "string" && !existingAttributes.gender
      ? { gender: item.gender }
      : {}),
    ...(typeof item.material === "string" && !existingAttributes.material
      ? { material: item.material }
      : {}),
    ...(typeof item.fit === "string" && !existingAttributes.fit
      ? { fit: item.fit }
      : {}),
  };

  return {
    ...item,
    categoryId: matchedNode?.id || String(item.categoryId || "top-wear"),
    category: matchedNode?.name || categoryLabel,
    fulfillmentType,
    sellerId: String(item.sellerId || RABBIT_FLAGSHIP_SELLER.id),
    seller: (item.seller as Listing["seller"]) || RABBIT_FLAGSHIP_SELLER,
    currency: item.currency === "ETB" ? "ETB" : "USD",
    attributes: mergedAttributes,
    tags: Array.isArray(item.tags) ? (item.tags as string[]) : [],
  } as Listing;
}

export async function applyMockDelay(request: Request): Promise<void> {
  if (typeof process !== "undefined" && process.env?.VITEST) {
    return;
  }
  const headerDelay = request.headers.get("x-mock-delay");
  const delayMs = headerDelay !== null ? Number(headerDelay) : 100;
  if (!Number.isFinite(delayMs) || delayMs <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, Math.min(delayMs, 2000)));
}
