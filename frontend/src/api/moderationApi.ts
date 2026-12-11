import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { Listing } from "../types/listing.ts";
import type { ModerationAuditEntry } from "../types/monetization.ts";
import type { SellerProfile } from "../types/seller.ts";

export interface ModerationQueueResponse {
  listings: Listing[];
  sellers: SellerProfile[];
  pendingSellers: SellerProfile[];
  auditLog: ModerationAuditEntry[];
  sellerPlanUsage: Array<{
    sellerId: string;
    storeName: string;
    planTier: "free" | "pro";
    activeCount: number;
  }>;
  stats: {
    pendingListings: number;
    publishedListings: number;
    rejectedListings: number;
    pausedListings: number;
    pendingSellers: number;
  };
}

export function getModerationQueue(
  options: ApiRequestOptions = {},
): Promise<ModerationQueueResponse> {
  return apiFetch<ModerationQueueResponse>("/api/moderation/queue", options);
}

export function bulkModerateListings(
  payload: {
    listingIds: string[];
    action: "approve" | "reject" | "pause";
    reason?: string;
    adminOverride?: boolean;
    actorName?: string;
  },
  options: ApiRequestOptions = {},
): Promise<{
  updatedCount: number;
  updatedListings: Listing[];
  skippedCapLimit: Array<{ listingId: string; name: string; sellerId: string }>;
  auditLog: ModerationAuditEntry[];
}> {
  return apiFetch("/api/moderation/listings/bulk", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}
