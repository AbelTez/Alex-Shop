import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { CurrencyCode } from "../types/listing.ts";

export interface OfferRecord {
  _id: string;
  listingId: string;
  listingName: string;
  sellerId: string;
  buyerName: string;
  buyerEmail: string;
  amount: number | null;
  currency: CurrencyCode;
  message: string;
  type: "offer" | "inquiry";
  status: "pending" | "accepted" | "countered";
  createdAt: string;
}

export interface BookingRecord {
  _id: string;
  listingId: string;
  listingName: string;
  sellerId: string;
  slot: string;
  serviceArea: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  quotedPrice: number;
  currency: CurrencyCode;
  status: "confirmed" | "requested";
  linkedOrderId?: string;
  linkedListingId?: string;
  createdAt: string;
}

export function getOffersForListing(
  listingId: string,
  options: ApiRequestOptions = {},
): Promise<OfferRecord[]> {
  return apiFetch<OfferRecord[]>(
    `/api/listings/${encodeURIComponent(listingId)}/offers`,
    options,
  );
}

export function submitListingOffer(
  listingId: string,
  payload: {
    buyerName?: string;
    buyerEmail?: string;
    amount?: number | null;
    currency?: CurrencyCode;
    message?: string;
    type?: "offer" | "inquiry";
  },
  options: ApiRequestOptions = {},
): Promise<OfferRecord> {
  return apiFetch<OfferRecord>(
    `/api/listings/${encodeURIComponent(listingId)}/offers`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export function revealListingPhone(
  listingId: string,
  options: ApiRequestOptions = {},
): Promise<{ listingId: string; phone: string }> {
  return apiFetch<{ listingId: string; phone: string }>(
    `/api/listings/${encodeURIComponent(listingId)}/reveal-phone`,
    {
      method: "POST",
      delayMs: 80,
      ...options,
    },
  );
}

export function getBookingsForListing(
  listingId: string,
  options: ApiRequestOptions = {},
): Promise<BookingRecord[]> {
  return apiFetch<BookingRecord[]>(
    `/api/listings/${encodeURIComponent(listingId)}/bookings`,
    options,
  );
}

export function createServiceBooking(
  listingId: string,
  payload: {
    slot: string;
    serviceArea: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    notes?: string;
  },
  options: ApiRequestOptions = {},
): Promise<BookingRecord> {
  return apiFetch<BookingRecord>(
    `/api/listings/${encodeURIComponent(listingId)}/bookings`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}
