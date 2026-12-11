import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import type { Listing, ListingStatus } from "../../types/listing.ts";
import type { ModerationStatus } from "../../types/monetization.ts";
import { applyMockDelay, writeMockStore } from "../storage.ts";
import {
  appendModerationAudit,
  attachActiveBoostsToListings,
  countActiveSellerListings,
  loadInitialListingsWithDrafts,
  loadModerationAudit,
  loadSellersList,
  validateSellerPublishingCap,
} from "./monetizationStore.ts";

export const moderationHandlers = [
  http.get("/api/moderation/queue", async ({ request }) => {
    await applyMockDelay(request);
    const listings = attachActiveBoostsToListings(loadInitialListingsWithDrafts());
    const sellers = loadSellersList();
    const auditLog = loadModerationAudit();

    const sellerPlanUsage = sellers.map((seller) => ({
      sellerId: seller._id,
      storeName: seller.storeName,
      planTier: seller.planTier || "free",
      activeCount: countActiveSellerListings(listings, seller._id),
    }));

    return HttpResponse.json({
      listings,
      sellers,
      pendingSellers: sellers.filter(
        (s) => s.verificationStatus === "pending_review",
      ),
      auditLog,
      sellerPlanUsage,
      stats: {
        pendingListings: listings.filter(
          (l) =>
            l.status === "draft" &&
            l.moderationStatus !== "rejected",
        ).length,
        publishedListings: listings.filter((l) => l.status === "published").length,
        rejectedListings: listings.filter(
          (l) => l.moderationStatus === "rejected",
        ).length,
        pausedListings: listings.filter((l) => l.status === "paused").length,
        pendingSellers: sellers.filter(
          (s) => s.verificationStatus === "pending_review",
        ).length,
      },
    });
  }),

  http.post("/api/moderation/listings/bulk", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      listingIds?: string[];
      action?: "approve" | "reject" | "pause";
      reason?: string;
      adminOverride?: boolean;
      actorName?: string;
    };

    const ids = Array.isArray(body.listingIds) ? body.listingIds : [];
    if (ids.length === 0) {
      return HttpResponse.json(
        { message: "Select at least one listing.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const action = body.action || "approve";
    const reasonText = String(body.reason || "").trim();
    if (action === "reject" && !reasonText) {
      return HttpResponse.json(
        {
          message: "Please provide a reason when rejecting listings.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    let workingListings = loadInitialListingsWithDrafts();
    const updatedListings: Listing[] = [];
    const skippedCapLimit: Array<{ listingId: string; name: string; sellerId: string }> = [];
    const actorName = body.actorName?.trim() || "Store Admin";
    const nowIso = new Date().toISOString();

    for (const targetId of ids) {
      const idx = workingListings.findIndex((item) => item._id === targetId);
      if (idx === -1) continue;
      const current = workingListings[idx];

      if (action === "approve") {
        const capCheck = validateSellerPublishingCap({
          listings: workingListings,
          sellerId: current.sellerId,
          excludeListingId: current._id,
          targetStatus: "published",
          adminOverride: Boolean(body.adminOverride),
        });
        if (!capCheck.allowed) {
          skippedCapLimit.push({
            listingId: current._id,
            name: current.name,
            sellerId: current.sellerId,
          });
          continue;
        }
      }

      const nextStatus: ListingStatus =
        action === "approve"
          ? "published"
          : action === "reject"
            ? "draft"
            : "paused";
      const nextModStatus: ModerationStatus =
        action === "approve"
          ? "approved"
          : action === "reject"
            ? "rejected"
            : current.moderationStatus || "pending_review";
      const resolvedReason =
        reasonText ||
        (action === "approve"
          ? "Approved via Admin Moderation Queue."
          : "Paused by Admin Moderation.");

      const nextListing: Listing = {
        ...current,
        status: nextStatus,
        moderationStatus: nextModStatus,
        moderationReason: resolvedReason,
        moderatedAt: nowIso,
      };
      workingListings = [
        ...workingListings.slice(0, idx),
        nextListing,
        ...workingListings.slice(idx + 1),
      ];
      updatedListings.push(nextListing);

      appendModerationAudit({
        targetType: "listing",
        targetId: current._id,
        targetName: current.name,
        sellerId: current.sellerId,
        sellerName: current.seller?.storeName,
        action:
          action === "approve"
            ? "approve_listing"
            : action === "reject"
              ? "reject_listing"
              : "pause_listing",
        previousStatus: current.status,
        nextStatus,
        reason: resolvedReason,
        actorName,
      });
    }

    if (ids.length === 1 && updatedListings.length === 0 && skippedCapLimit.length === 1) {
      return HttpResponse.json(
        {
          message: `${skippedCapLimit[0].name}'s seller reached the Free plan 5-listing cap. Enable Admin Override or ask the seller to upgrade.`,
          code: "PLAN_LIMIT_REACHED",
        },
        { status: 402 },
      );
    }

    writeMockStore(API_STORAGE_KEYS.LISTINGS, workingListings);

    return HttpResponse.json({
      updatedCount: updatedListings.length,
      updatedListings,
      skippedCapLimit,
      auditLog: loadModerationAudit(),
    });
  }),
];
