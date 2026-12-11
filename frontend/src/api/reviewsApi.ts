import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { ReviewRecord } from "../mocks/handlers/reviewsHandlers.ts";

export type { ReviewRecord };

export function getReviewsByListingId(
  listingId: string,
  options: ApiRequestOptions = {},
): Promise<ReviewRecord[]> {
  return apiFetch<ReviewRecord[]>(
    `/api/listings/${encodeURIComponent(listingId)}/reviews`,
    options,
  );
}

export function addReview(
  listingId: string,
  payload: {
    userName?: string;
    userEmail?: string;
    rating: number;
    title?: string;
    comment: string;
  },
  options: ApiRequestOptions = {},
): Promise<ReviewRecord> {
  return apiFetch<ReviewRecord>(
    `/api/listings/${encodeURIComponent(listingId)}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export const getReviewsByProductId = getReviewsByListingId;
