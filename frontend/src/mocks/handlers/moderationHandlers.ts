import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { SEED_LISTING_REPORTS } from "../../data/chatSeeds.ts";
import type {
  ListingReportCategory,
  ListingReportRecord,
  ListingReportStatus,
} from "../../types/chat.ts";
import type { Listing, ListingStatus } from "../../types/listing.ts";
import type { ModerationStatus } from "../../types/monetization.ts";
import { applyMockDelay, readMockStore, writeMockStore } from "../storage.ts";
import {
  appendModerationAudit,
  attachActiveBoostsToListings,
  countActiveSellerListings,
  loadInitialListingsWithDrafts,
  loadModerationAudit,
  loadSellersList,
  validateSellerPublishingCap,
} from "./monetizationStore.ts";

function loadListingReports(): ListingReportRecord[] {
  return readMockStore<ListingReportRecord[]>(
    API_STORAGE_KEYS.LISTING_REPORTS,
    SEED_LISTING_REPORTS,
  );
}

function saveListingReports(
  reports: ListingReportRecord[],
): ListingReportRecord[] {
  return writeMockStore(API_STORAGE_KEYS.LISTING_REPORTS, reports);
}

export const moderationHandlers = [
  http.get("/api/moderation/queue", async ({ request }) => {
    await applyMockDelay(request);
    const listings = attachActiveBoostsToListings(loadInitialListingsWithDrafts());
    const sellers = loadSellersList();
    const auditLog = loadModerationAudit();
    const reports = loadListingReports();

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
      reports,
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
        openReports: reports.filter((r) => r.status === "open").length,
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

  http.get("/api/moderation/reports", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(loadListingReports());
  }),

  http.post("/api/moderation/reports", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      listingId?: string;
      reporterName?: string;
      reporterEmail?: string;
      category?: ListingReportCategory;
      details?: string;
    };

    const listing = loadInitialListingsWithDrafts().find(
      (l) => l._id === body.listingId || l.slug === body.listingId,
    );
    if (!listing) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const details = String(body.details || "").trim();
    if (!details) {
      return HttpResponse.json(
        {
          message: "Describe why this listing is being reported.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const report: ListingReportRecord = {
      _id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      listingId: listing._id,
      listingName: listing.name,
      sellerId: listing.sellerId,
      sellerName: listing.seller?.storeName || listing.brand || "Rabbit Store",
      reporterName: String(body.reporterName || "Marketplace Shopper").trim(),
      reporterEmail: String(body.reporterEmail || "shopper@example.com")
        .trim()
        .toLowerCase(),
      category: body.category || "other",
      details,
      status: "open",
      createdAt: new Date().toISOString(),
    };

    saveListingReports([report, ...loadListingReports()]);
    return HttpResponse.json(report, { status: 201 });
  }),

  http.patch("/api/moderation/reports/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      status?: ListingReportStatus;
      resolutionNote?: string;
      pauseListing?: boolean;
      actorName?: string;
    };

    const reports = loadListingReports();
    const idx = reports.findIndex((r) => r._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Report not found", code: "REPORT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const target = reports[idx];
    const nextStatus: ListingReportStatus =
      body.status === "dismissed" || body.status === "action_taken"
        ? body.status
        : body.pauseListing
          ? "action_taken"
          : "dismissed";

    if (body.pauseListing) {
      const listings = loadInitialListingsWithDrafts();
      const lIdx = listings.findIndex((l) => l._id === target.listingId);
      if (lIdx !== -1) {
        const previous = listings[lIdx];
        const nextListings = [...listings];
        nextListings[lIdx] = {
          ...previous,
          status: "paused",
          moderationReason:
            body.resolutionNote?.trim() || `Paused after user report (${target.category}).`,
          moderatedAt: new Date().toISOString(),
        };
        writeMockStore(API_STORAGE_KEYS.LISTINGS, nextListings);
        appendModerationAudit({
          targetType: "listing",
          targetId: previous._id,
          targetName: previous.name,
          sellerId: previous.sellerId,
          sellerName: previous.seller?.storeName,
          action: "pause_listing",
          previousStatus: previous.status,
          nextStatus: "paused",
          reason:
            body.resolutionNote?.trim() ||
            `User report resolved: ${target.category}`,
          actorName: body.actorName?.trim() || "Store Admin",
        });
      }
    }

    const updatedReport: ListingReportRecord = {
      ...target,
      status: nextStatus,
      resolutionNote:
        body.resolutionNote?.trim() ||
        (nextStatus === "action_taken"
          ? "Listing paused pending seller review."
          : "Reviewed by moderation — no policy violation found."),
      resolvedAt: new Date().toISOString(),
    };
    const nextReports = [...reports];
    nextReports[idx] = updatedReport;
    saveListingReports(nextReports);
    return HttpResponse.json(updatedReport);
  }),
];
