/**
 * Typed HTTP API client and error model.
 * All server-owned state flows through real `fetch` calls intercepted by MSW in
 * frontend-only mode and handled by the real backend once connected.
 */

export const API_STORAGE_KEYS = {
  LISTINGS: "rabbit_api_products_v1",
  PRODUCTS: "rabbit_api_products_v1",
  INVENTORY_LOGS: "rabbit_api_inventory_logs_v1",
  RESTOCK_ALERTS: "rabbit_api_restock_alerts_v1",
  ORDERS: "rabbit_api_orders_v1",
  USERS: "rabbit_api_users_v1",
  AUTH_SESSION: "rabbit_api_session_v1",
  SELLERS: "rabbit_api_sellers_v1",
  COMMISSION_RULES: "rabbit_api_commission_rules_v1",
  BOOST_PURCHASES: "rabbit_api_boosts_v1",
  SUBSCRIPTIONS: "rabbit_api_subscriptions_v1",
  PAYOUT_REQUESTS: "rabbit_api_payouts_v1",
  MODERATION_AUDIT: "rabbit_api_moderation_audit_v1",
  COUPONS: "rabbit_api_coupons_v1",
  REVIEWS: "rabbit_api_reviews_v1",
  OFFERS: "rabbit_api_offers_v1",
  CHAT_THREADS: "rabbit_api_chat_threads_v1",
  LISTING_REPORTS: "rabbit_api_listing_reports_v1",
  BOOKINGS: "rabbit_api_bookings_v1",
  NEWSLETTER: "rabbit_api_newsletter_v1",
  CONTACT_MESSAGES: "rabbit_api_contact_messages_v1",
  BUYER_REQUESTS: "rabbit_api_buyer_requests_v1",
  SELLER_QUOTES: "rabbit_api_seller_quotes_v1",
} as const;

export const STORAGE_SYNC_EVENT = "rabbit:api-storage-updated";
export const MARKETPLACE_SYNC_CHANNEL = "rabbit-marketplace-sync";

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "";

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    code = "API_ERROR",
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface ApiRequestOptions {
  signal?: AbortSignal;
  delayMs?: number;
  headers?: Record<string, string>;
}

interface ErrorResponseShape {
  message?: string;
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

function buildRequestUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (API_BASE_URL) return `${API_BASE_URL}${path}`;
  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    return `${window.location.origin}${path}`;
  }
  return `http://localhost:5173${path}`;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { delayMs?: number } = {},
): Promise<T> {
  const { delayMs, headers, body, ...rest } = init;
  const finalHeaders: Record<string, string> = {
    ...(body && typeof body === "string" ? { "Content-Type": "application/json" } : {}),
    ...(typeof delayMs === "number" ? { "x-mock-delay": String(delayMs) } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  const response = await fetch(buildRequestUrl(path), {
    ...rest,
    headers: finalHeaders,
    body,
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const errPayload =
      parsed && typeof parsed === "object" ? (parsed as ErrorResponseShape) : {};
    throw new ApiError(
      response.status,
      errPayload.message || errPayload.error || `Request failed (${response.status})`,
      errPayload.code || "API_ERROR",
      errPayload.fieldErrors,
    );
  }

  return parsed as T;
}
