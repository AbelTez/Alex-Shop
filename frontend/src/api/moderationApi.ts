import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type {
  ListingReportCategory,
  ListingReportRecord,
  ListingReportStatus,
} from "../types/chat.ts";
import type { Listing } from "../types/listing.ts";
import type { ModerationAuditEntry } from "../types/monetization.ts";
import type { SellerProfile } from "../types/seller.ts";

export interface ModerationQueueResponse {
  listings: Listing[];
  sellers: SellerProfile[];
  pendingSellers: SellerProfile[];
  auditLog: ModerationAuditEntry[];
  reports: ListingReportRecord[];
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
    openReports: number;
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

export function reportListing(
  payload: {
    listingId: string;
    reporterName?: string;
    reporterEmail?: string;
    category: ListingReportCategory;
    details: string;
  },
  options: ApiRequestOptions = {},
): Promise<ListingReportRecord> {
  return apiFetch<ListingReportRecord>("/api/moderation/reports", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function resolveListingReport(
  reportId: string,
  payload: {
    status: ListingReportStatus;
    resolutionNote?: string;
    pauseListing?: boolean;
    actorName?: string;
  },
  options: ApiRequestOptions = {},
): Promise<ListingReportRecord> {
  return apiFetch<ListingReportRecord>(
    `/api/moderation/reports/${encodeURIComponent(reportId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}
