import { QueryClient } from "@tanstack/react-query";
import {
  API_STORAGE_KEYS,
  MARKETPLACE_SYNC_CHANNEL,
  STORAGE_SYNC_EVENT,
} from "../api/client.ts";
import type { ListingQueryParams } from "../api/listingsApi.ts";
import type { OrderFilterParams } from "../api/ordersApi.ts";

export const queryKeys = {
  listings: {
    all: ["listings"] as const,
    list: (params: ListingQueryParams) => ["listings", "list", params] as const,
    detail: (idOrSlug: string, includeDrafts = false) =>
      ["listings", "detail", idOrSlug, includeDrafts] as const,
    related: (listingId: string, limit = 4) =>
      ["listings", "related", listingId, limit] as const,
    inventoryLogs: ["inventory-logs"] as const,
    reviews: (listingId: string) => ["reviews", listingId] as const,
    restockAlert: (sku: string) => ["restock-alert", sku] as const,
  },
  orders: {
    all: ["orders"] as const,
    list: (filters: OrderFilterParams = {}) =>
      ["orders", "list", filters] as const,
    detail: (orderId: string) => ["orders", "detail", orderId] as const,
    purchaseCheck: (email: string, listingId: string) =>
      ["orders", "purchase-check", email, listingId] as const,
  },
  auth: {
    me: ["auth", "me"] as const,
    users: ["users"] as const,
  },
  coupons: {
    all: ["coupons"] as const,
  },
  monetization: {
    all: ["monetization"] as const,
    dashboard: ["monetization", "dashboard"] as const,
    commissionRules: ["monetization", "commission-rules"] as const,
    boosts: ["monetization", "boosts"] as const,
    payouts: ["monetization", "payouts"] as const,
  },
  moderation: {
    all: ["moderation"] as const,
    queue: ["moderation", "queue"] as const,
    reports: ["moderation", "reports"] as const,
  },
  requests: {
    all: ["requests"] as const,
    list: (params: Record<string, unknown>) =>
      ["requests", "list", params] as const,
    detail: (requestId: string) => ["requests", "detail", requestId] as const,
  },
  chat: {
    all: ["chat"] as const,
    threads: ["chat", "threads"] as const,
    thread: (threadId: string) => ["chat", "thread", threadId] as const,
  },
};

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: (failureCount, error) => {
          const status = (error as { status?: number })?.status;
          if (status && status >= 400 && status < 500) return false;
          return failureCount < 1;
        },
        refetchOnWindowFocus: false,
      },
    },
  });
}

export const appQueryClient = createAppQueryClient();

const STORAGE_KEY_INVALIDATIONS: Readonly<
  Record<string, readonly (readonly unknown[])[]>
> = {
  [API_STORAGE_KEYS.LISTINGS]: [queryKeys.listings.all],
  [API_STORAGE_KEYS.INVENTORY_LOGS]: [queryKeys.listings.inventoryLogs],
  [API_STORAGE_KEYS.ORDERS]: [queryKeys.orders.all, queryKeys.listings.all],
  [API_STORAGE_KEYS.AUTH_SESSION]: [queryKeys.auth.me],
  [API_STORAGE_KEYS.USERS]: [queryKeys.auth.users, queryKeys.auth.me],
  [API_STORAGE_KEYS.SELLERS]: [["sellers"], ["monetization"], ["moderation"], queryKeys.listings.all],
  [API_STORAGE_KEYS.COMMISSION_RULES]: [["monetization"], ["sellers"], queryKeys.listings.all],
  [API_STORAGE_KEYS.BOOST_PURCHASES]: [["monetization"], ["sellers"], queryKeys.listings.all],
  [API_STORAGE_KEYS.SUBSCRIPTIONS]: [["monetization"], ["sellers"], queryKeys.listings.all],
  [API_STORAGE_KEYS.PAYOUT_REQUESTS]: [["monetization"], ["sellers"]],
  [API_STORAGE_KEYS.MODERATION_AUDIT]: [["moderation"], queryKeys.listings.all],
  [API_STORAGE_KEYS.COUPONS]: [queryKeys.coupons.all],
  [API_STORAGE_KEYS.REVIEWS]: [["reviews"], queryKeys.listings.all],
  [API_STORAGE_KEYS.OFFERS]: [["offers"], ["chat"]],
  [API_STORAGE_KEYS.CHAT_THREADS]: [["chat"], ["offers"], ["sellers"]],
  [API_STORAGE_KEYS.LISTING_REPORTS]: [["moderation"]],
  [API_STORAGE_KEYS.BOOKINGS]: [["bookings"], ["sellers"]],
  [API_STORAGE_KEYS.RESTOCK_ALERTS]: [["restock-alert"]],
};

/**
 * Connects cross-tab (`storage`, `BroadcastChannel`) and in-tab sync events directly
 * to TanStack Query cache invalidation, replacing per-component listener boilerplate.
 */
export function attachQuerySyncListeners(client: QueryClient): () => void {
  if (typeof window === "undefined") return () => {};

  const invalidateForKey = (storageKey: string | null | undefined) => {
    if (!storageKey) return;
    const queryPrefixes = STORAGE_KEY_INVALIDATIONS[storageKey];
    if (!queryPrefixes) return;
    for (const queryKey of queryPrefixes) {
      void client.invalidateQueries({ queryKey });
    }
  };

  const handleCrossTabStorage = (event: StorageEvent) => {
    invalidateForKey(event.key);
  };

  const handleInTabSync = (event: Event) => {
    const customEvent = event as CustomEvent<{ key?: string }>;
    invalidateForKey(customEvent.detail?.key);
  };

  window.addEventListener("storage", handleCrossTabStorage);
  window.addEventListener(STORAGE_SYNC_EVENT, handleInTabSync);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(MARKETPLACE_SYNC_CHANNEL);
    channel.onmessage = (event: MessageEvent<{ key?: string }>) => {
      invalidateForKey(event.data?.key);
    };
  }

  return () => {
    window.removeEventListener("storage", handleCrossTabStorage);
    window.removeEventListener(STORAGE_SYNC_EVENT, handleInTabSync);
    channel?.close();
  };
}
