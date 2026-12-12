import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type {
  BuyerRequestWithQuotes,
  SellerQuote,
} from "../types/request.ts";

export interface BuyerRequestQueryParams {
  status?: string;
  categoryId?: string;
  location?: string;
  buyerEmail?: string;
  search?: string;
  /** Index signature so the params object can key a react-query cache entry. */
  [key: string]: string | undefined;
}

export interface BuyerRequestListResponse {
  items: BuyerRequestWithQuotes[];
  total: number;
}

function toQueryString(params: BuyerRequestQueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function getBuyerRequests(
  params: BuyerRequestQueryParams = {},
  options: ApiRequestOptions = {},
) {
  return apiFetch<BuyerRequestListResponse>(
    `/api/requests${toQueryString(params)}`,
    options,
  );
}

export function getBuyerRequestById(
  requestId: string,
  options: ApiRequestOptions = {},
) {
  return apiFetch<BuyerRequestWithQuotes>(`/api/requests/${requestId}`, options);
}

export interface CreateBuyerRequestPayload {
  buyerEmail: string;
  buyerName?: string;
  title: string;
  description: string;
  categoryId: string;
  attributes: Record<string, unknown>;
  budgetMinUsd: number;
  budgetMaxUsd: number;
  location: string;
}

export function createBuyerRequest(
  payload: CreateBuyerRequestPayload,
  options: ApiRequestOptions = {},
) {
  return apiFetch<BuyerRequestWithQuotes>("/api/requests", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function closeBuyerRequest(
  requestId: string,
  options: ApiRequestOptions = {},
) {
  return apiFetch<BuyerRequestWithQuotes>(`/api/requests/${requestId}/close`, {
    method: "PATCH",
    ...options,
  });
}

export interface SubmitQuotePayload {
  requestId: string;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  priceUsd: number;
  leadTimeDays: number;
  message: string;
}

export function submitSellerQuote(
  { requestId, ...body }: SubmitQuotePayload,
  options: ApiRequestOptions = {},
) {
  return apiFetch<SellerQuote>(`/api/requests/${requestId}/quotes`, {
    method: "POST",
    body: JSON.stringify(body),
    ...options,
  });
}

export function acceptSellerQuote(
  quoteId: string,
  options: ApiRequestOptions = {},
) {
  return apiFetch<BuyerRequestWithQuotes>(`/api/quotes/${quoteId}/accept`, {
    method: "PATCH",
    ...options,
  });
}

/** Marks an accepted quote paid. Returns 409 OFFER_ALREADY_PAID if reused. */
export function markQuotePaid(
  quoteId: string,
  orderId?: string,
  options: ApiRequestOptions = {},
) {
  return apiFetch<SellerQuote>(`/api/quotes/${quoteId}/paid`, {
    method: "PATCH",
    body: JSON.stringify({ orderId }),
    ...options,
  });
}
