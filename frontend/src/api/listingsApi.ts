import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { FulfillmentType, Listing } from "../types/listing.ts";

export interface ListingFacets {
  category: Record<string, number>;
  gender: { Men: number; Women: number };
  color: Record<string, number>;
  size: Record<string, number>;
  brand: Record<string, number>;
  material: Record<string, number>;
  location?: Record<string, number>;
  fulfillmentType?: Record<FulfillmentType, number>;
  dynamicAttributes?: Record<string, Record<string, number>>;
}

export interface ListingQueryParams {
  includeDrafts?: boolean;
  collection?: string;
  category?: string;
  fulfillmentType?: string;
  location?: string;
  gender?: string;
  color?: string;
  size?: string;
  material?: string;
  brand?: string;
  minPrice?: number | string;
  maxPrice?: number | string;
  search?: string;
  sortBy?: string;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  page?: number;
  limit?: number;
  attributes?: Record<string, string>;
}

export interface ListingsQueryResponse {
  items: Listing[];
  promotedItems?: Listing[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: ListingFacets;
}

export interface InventoryLogEntry {
  id: string;
  timestamp: string;
  productId: string;
  productName: string;
  sku: string;
  delta: number;
  previousStock?: number;
  newStock?: number;
  reason: string;
}

export interface RestockAlertRecord {
  sku: string;
  email: string;
}

function buildListingsSearchParams(params: ListingQueryParams): string {
  const sp = new URLSearchParams();
  const entries: Array<[string, string | number | boolean | undefined]> = [
    ["includeDrafts", params.includeDrafts],
    ["collection", params.collection],
    ["category", params.category],
    ["fulfillmentType", params.fulfillmentType],
    ["location", params.location && params.location !== "all" ? params.location : undefined],
    ["gender", params.gender],
    ["color", params.color],
    ["size", params.size],
    ["material", params.material],
    ["brand", params.brand],
    ["minPrice", params.minPrice],
    [
      "maxPrice",
      params.maxPrice !== undefined &&
      Number.isFinite(Number(params.maxPrice))
        ? params.maxPrice
        : undefined,
    ],
    ["search", params.search],
    ["sortBy", params.sortBy],
    ["isNewArrival", params.isNewArrival],
    ["isBestSeller", params.isBestSeller],
    ["page", params.page],
    ["limit", params.limit],
  ];

  for (const [key, val] of entries) {
    if (val !== undefined && val !== null && val !== "") {
      sp.set(key, String(val));
    }
  }

  if (params.attributes) {
    for (const [attrKey, attrValue] of Object.entries(params.attributes)) {
      if (attrValue) sp.set(`attr_${attrKey}`, attrValue);
    }
  }

  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export function getListings(
  params: ListingQueryParams = {},
  options: ApiRequestOptions = {},
): Promise<ListingsQueryResponse> {
  return apiFetch<ListingsQueryResponse>(
    `/api/listings${buildListingsSearchParams(params)}`,
    {
      signal: options.signal,
      delayMs: options.delayMs,
    },
  );
}

export function getListingById(
  idOrSlug: string,
  options: ApiRequestOptions & { includeDrafts?: boolean } = {},
): Promise<Listing> {
  const { includeDrafts = false, ...rest } = options;
  const qs = includeDrafts ? "?includeDrafts=true" : "";
  return apiFetch<Listing>(
    `/api/listings/${encodeURIComponent(idOrSlug)}${qs}`,
    rest,
  );
}

export function getRelatedListings(
  listingId: string,
  limit = 4,
  options: ApiRequestOptions = {},
): Promise<Listing[]> {
  return apiFetch<Listing[]>(
    `/api/listings/${encodeURIComponent(listingId)}/related?limit=${limit}`,
    options,
  );
}

export function createListing(
  payload: Record<string, unknown>,
  options: ApiRequestOptions = {},
): Promise<Listing> {
  return apiFetch<Listing>("/api/listings", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function updateListing(
  listingId: string,
  updates: Record<string, unknown>,
  options: ApiRequestOptions = {},
): Promise<Listing> {
  return apiFetch<Listing>(`/api/listings/${encodeURIComponent(listingId)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
    ...options,
  });
}

export function deleteListing(
  listingId: string,
  options: ApiRequestOptions = {},
): Promise<{ deletedId: string }> {
  return apiFetch<{ deletedId: string }>(
    `/api/listings/${encodeURIComponent(listingId)}`,
    {
      method: "DELETE",
      ...options,
    },
  );
}

export function adjustVariantStock(
  listingId: string,
  sku: string,
  delta: number,
  reason = "manual_adjustment",
  options: ApiRequestOptions = {},
): Promise<Listing> {
  return apiFetch<Listing>(
    `/api/listings/${encodeURIComponent(listingId)}/stock`,
    {
      method: "POST",
      body: JSON.stringify({ sku, delta, reason }),
      ...options,
    },
  );
}

export function getInventoryLogs(
  options: ApiRequestOptions = {},
): Promise<InventoryLogEntry[]> {
  return apiFetch<InventoryLogEntry[]>("/api/inventory-logs", options);
}

export function getRestockAlert(
  sku: string,
  options: ApiRequestOptions = {},
): Promise<RestockAlertRecord | null> {
  return apiFetch<RestockAlertRecord | null>(
    `/api/restock-alerts/${encodeURIComponent(sku)}`,
    { delayMs: 80, ...options },
  );
}

export function subscribeRestockAlert(
  sku: string,
  email: string,
  options: ApiRequestOptions = {},
): Promise<RestockAlertRecord> {
  return apiFetch<RestockAlertRecord>("/api/restock-alerts", {
    method: "POST",
    body: JSON.stringify({ sku, email }),
    delayMs: 120,
    ...options,
  });
}

export function cancelRestockAlert(
  sku: string,
  options: ApiRequestOptions = {},
): Promise<{ sku: string; cancelled: boolean }> {
  return apiFetch<{ sku: string; cancelled: boolean }>(
    `/api/restock-alerts/${encodeURIComponent(sku)}`,
    {
      method: "DELETE",
      delayMs: 80,
      ...options,
    },
  );
}

// Transitional product aliases
export const getProducts = getListings;
export const getProductById = getListingById;
export const getRelatedProducts = getRelatedListings;
export const createProduct = createListing;
export const updateProduct = updateListing;
export const deleteProduct = deleteListing;
