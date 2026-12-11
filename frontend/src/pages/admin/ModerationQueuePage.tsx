import { useMemo, useState } from "react";
import {
  HiOutlineCheckBadge,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineNoSymbol,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  FREE_PLAN_ACTIVE_LIMIT,
  MODERATION_REASON_PRESETS,
} from "../../data/monetization.ts";
import {
  useModerationMutations,
  useModerationQueueQuery,
} from "../../hooks/queries/useModerationQueries.ts";
import { useSellerMutations } from "../../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../../hooks/useDocumentMeta.js";
import {
  getListingDisplayImages,
  getListingPriceRange,
} from "../../utils/listingHelpers.ts";

type ModerationFilterTab =
  | "pending_review"
  | "published"
  | "rejected"
  | "paused"
  | "all";

/**
 * Admin Moderation Queue (/admin/moderation):
 * - Filters newly created drafts, rejected items, paused & live listings
 * - Supports bulk approve, reject with mandatory reason, and pause actions
 * - Surfaces Free-tier 5-listing cap with optional Admin Override
 * - Includes Seller KYC Verification approvals and an immutable Audit Trail
 */
export default function ModerationQueuePage() {
  useDocumentMeta({
    title: "Admin · Moderation Queue",
    description:
      "Review draft marketplace submissions, approve or reject listings with audit reasons, and verify seller accounts.",
    noIndex: true,
  });

  const { user } = useAuth();
  const { formatPrice } = useMarketplace();
  const queueQuery = useModerationQueueQuery();
  const { bulkModerateMutation, resolveReportMutation } = useModerationMutations();
  const { verificationMutation } = useSellerMutations();

  const [statusTab, setStatusTab] =
    useState<ModerationFilterTab>("pending_review");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reasonInput, setReasonInput] = useState<string>(
    MODERATION_REASON_PRESETS[0],
  );
  const [adminOverride, setAdminOverride] = useState(false);

  const listings = useMemo(
    () => queueQuery.data?.listings || [],
    [queueQuery.data?.listings],
  );
  const pendingSellers = queueQuery.data?.pendingSellers || [];
  const auditLog = queueQuery.data?.auditLog || [];
  const reports = queueQuery.data?.reports || [];
  const sellerPlanUsage = useMemo(
    () => queueQuery.data?.sellerPlanUsage || [],
    [queueQuery.data?.sellerPlanUsage],
  );
  const stats = queueQuery.data?.stats;

  const usageBySellerId = useMemo(() => {
    const map = new Map<string, { planTier: "free" | "pro"; activeCount: number }>();
    for (const row of sellerPlanUsage) {
      map.set(row.sellerId, {
        planTier: row.planTier,
        activeCount: row.activeCount,
      });
    }
    return map;
  }, [sellerPlanUsage]);

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      switch (statusTab) {
        case "pending_review":
          return (
            item.status === "draft" && item.moderationStatus !== "rejected"
          );
        case "rejected":
          return item.moderationStatus === "rejected";
        case "paused":
          return item.status === "paused";
        case "published":
          return item.status === "published";
        default:
          return true;
      }
    });
  }, [listings, statusTab]);

  const visibleIds = filteredListings.map((item) => item._id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleModerate = async (
    targetIds: string[],
    action: "approve" | "reject" | "pause",
  ) => {
    if (targetIds.length === 0) {
      toast.error("Select at least one listing first.");
      return;
    }
    const cleanReason = reasonInput.trim();
    if (action === "reject" && !cleanReason) {
      toast.error("Provide a moderation reason before rejecting listings.");
      return;
    }

    try {
      const result = await bulkModerateMutation.mutateAsync({
        listingIds: targetIds,
        action,
        reason:
          action === "approve" &&
          (!cleanReason || cleanReason === MODERATION_REASON_PRESETS[0])
            ? "Approved — photos, specs, and pricing verified."
            : cleanReason,
        adminOverride,
        actorName: user?.name || "Store Admin",
      });

      setSelectedIds((prev) => prev.filter((id) => !targetIds.includes(id)));

      if (result.skippedCapLimit.length > 0) {
        toast.warning(
          `${result.updatedCount} updated; ${result.skippedCapLimit.length} skipped (seller Free tier 5-listing cap).`,
        );
      } else {
        toast.success(
          `${result.updatedCount} listing(s) ${
            action === "approve"
              ? "approved & published"
              : action === "reject"
                ? "rejected to draft"
                : "paused"
          }.`,
        );
      }
    } catch (err) {
      toast.error((err as Error).message || "Moderation action failed.");
    }
  };

  const handleVerifySeller = async (
    sellerId: string,
    storeName: string,
    status: "verified" | "rejected",
  ) => {
    try {
      await verificationMutation.mutateAsync({
        sellerId,
        status,
        reason:
          status === "verified"
            ? "Identity, municipal permit, and payout verified."
            : "KYC documents incomplete — please resubmit.",
      });
      toast.success(
        status === "verified"
          ? `${storeName} marked as Verified Seller.`
          : `${storeName} KYC returned as rejected.`,
      );
    } catch (err) {
      toast.error((err as Error).message || "Could not update seller KYC.");
    }
  };

  const handleResolveReport = async (
    reportId: string,
    pauseListing: boolean,
  ) => {
    try {
      await resolveReportMutation.mutateAsync({
        reportId,
        status: pauseListing ? "action_taken" : "dismissed",
        pauseListing,
        actorName: user?.name || "Store Admin",
      });
      toast.success(
        pauseListing
          ? "Report resolved & listing paused pending review."
          : "Report reviewed and dismissed.",
      );
    } catch (err) {
      toast.error((err as Error).message || "Could not resolve report.");
    }
  };

  if (queueQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-36 animate-pulse rounded-3xl bg-white" />
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
            Trust & Quality Operations
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-gray-900">
            Moderation Queue & Audit Log
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Approve new seller drafts, enforce quality policies with structured
            reasons, and verify stores.
          </p>
        </div>

        <Link
          to="/admin/monetization"
          className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-gray-800 hover:border-black"
        >
          Revenue & Commissions →
        </Link>
      </div>

      {/* Stats Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: "Pending Review",
            value: stats?.pendingListings ?? 0,
            tone: "text-amber-700 bg-amber-50 border-amber-200",
          },
          {
            label: "Published Live",
            value: stats?.publishedListings ?? 0,
            tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
          },
          {
            label: "Rejected Drafts",
            value: stats?.rejectedListings ?? 0,
            tone: "text-red-700 bg-red-50 border-red-200",
          },
          {
            label: "Paused Listings",
            value: stats?.pausedListings ?? 0,
            tone: "text-slate-700 bg-slate-100 border-slate-200",
          },
          {
            label: "Seller KYC Queue",
            value: stats?.pendingSellers ?? 0,
            tone: "text-indigo-700 bg-indigo-50 border-indigo-200",
          },
          {
            label: "Open User Reports",
            value: stats?.openReports ?? 0,
            tone: "text-rose-700 bg-rose-50 border-rose-200",
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 ${card.tone}`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
              {card.label}
            </p>
            <p className="mt-1 text-2xl font-black">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Reported Listings Queue */}
      {reports.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Flagged Listing Reports ({reports.filter((r) => r.status === "open").length} open)
            </h2>
          </div>

          <div className="space-y-3">
            {reports.map((rep) => (
              <div
                key={rep._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-100 bg-white p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {rep.listingName}
                    </span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                      {rep.category.replace("_", " ")}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rep.status === "open"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {rep.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{rep.details}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Reported by {rep.reporterName} ({rep.reporterEmail}) · Store:{" "}
                    {rep.sellerName}
                  </p>
                  {rep.resolutionNote && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-800">
                      Resolution: {rep.resolutionNote}
                    </p>
                  )}
                </div>

                {rep.status === "open" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={resolveReportMutation.isPending}
                      onClick={() => void handleResolveReport(rep._id, true)}
                      className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white hover:bg-red-700"
                    >
                      Pause Listing & Resolve
                    </button>
                    <button
                      type="button"
                      disabled={resolveReportMutation.isPending}
                      onClick={() => void handleResolveReport(rep._id, false)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 font-bold text-slate-700 hover:border-black"
                    >
                      Dismiss Report
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending Seller KYC Verification Approvals */}
      {pendingSellers.length > 0 && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-6">
          <div className="mb-4 flex items-center gap-2">
            <HiOutlineShieldCheck className="h-5 w-5 text-indigo-700" />
            <h2 className="text-base font-bold text-slate-900">
              Pending Seller Storefront Verifications ({pendingSellers.length})
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {pendingSellers.map((seller) => (
              <div
                key={seller._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-white p-4 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {seller.storeName}{" "}
                    <span className="font-normal text-slate-500">
                      ({seller.ownerName} · {seller.accountType})
                    </span>
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    {seller.city}
                    {seller.subCity ? `, ${seller.subCity}` : ""} ·{" "}
                    {seller.payoutMethod.type.toUpperCase()} (
                    {seller.payoutMethod.accountNumber})
                  </p>
                  {seller.verificationReason && (
                    <p className="mt-1 text-amber-800">
                      Status note: {seller.verificationReason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={verificationMutation.isPending}
                    onClick={() =>
                      void handleVerifySeller(
                        seller._id,
                        seller.storeName,
                        "verified",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                  >
                    <HiOutlineCheckBadge className="h-4 w-4" />
                    Verify Seller
                  </button>
                  <button
                    type="button"
                    disabled={verificationMutation.isPending}
                    onClick={() =>
                      void handleVerifySeller(
                        seller._id,
                        seller.storeName,
                        "rejected",
                      )
                    }
                    className="rounded-lg border border-red-200 px-3 py-1.5 font-bold text-red-600 hover:bg-red-50"
                  >
                    Reject KYC
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Listing Moderation Queue & Bulk Controls */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div className="flex flex-wrap gap-2" role="tablist">
            {(
              [
                {
                  id: "pending_review",
                  label: `Pending Review (${stats?.pendingListings ?? 0})`,
                },
                {
                  id: "published",
                  label: `Published (${stats?.publishedListings ?? 0})`,
                },
                {
                  id: "rejected",
                  label: `Rejected (${stats?.rejectedListings ?? 0})`,
                },
                {
                  id: "paused",
                  label: `Paused (${stats?.pausedListings ?? 0})`,
                },
                { id: "all", label: `All (${listings.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.id}
                onClick={() => {
                  setStatusTab(tab.id);
                  setSelectedIds([]);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  statusTab === tab.id
                    ? "bg-black text-white"
                    : "bg-slate-100 text-slate-600 hover:text-black"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={adminOverride}
              onChange={(e) => setAdminOverride(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Admin Override (bypass 5-slot Free plan cap)
          </label>
        </div>

        {/* Bulk Moderation Reason & Action Bar */}
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-gray-200 bg-slate-50 p-4 text-xs">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="moderation-reason-preset"
                className="mb-1 block font-bold text-slate-700"
              >
                Preset Reason
              </label>
              <select
                id="moderation-reason-preset"
                value={
                  MODERATION_REASON_PRESETS.includes(reasonInput)
                    ? reasonInput
                    : ""
                }
                onChange={(e) => {
                  if (e.target.value) setReasonInput(e.target.value);
                }}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="">Custom reason…</option>
                {MODERATION_REASON_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="moderation-reason-text"
                className="mb-1 block font-bold text-slate-700"
              >
                Audit Reason
              </label>
              <input
                id="moderation-reason-text"
                type="text"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Reason recorded in audit trail"
                className="w-72 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 font-bold text-slate-700">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              disabled={selectedIds.length === 0 || bulkModerateMutation.isPending}
              onClick={() => void handleModerate(selectedIds, "approve")}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              <HiOutlineCheckCircle className="h-4 w-4" />
              Bulk Approve
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || bulkModerateMutation.isPending}
              onClick={() => void handleModerate(selectedIds, "reject")}
              className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 font-bold text-white hover:bg-red-700 disabled:opacity-40"
            >
              <HiOutlineNoSymbol className="h-4 w-4" />
              Bulk Reject
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || bulkModerateMutation.isPending}
              onClick={() => void handleModerate(selectedIds, "pause")}
              className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 font-bold text-slate-700 hover:border-black disabled:opacity-40"
            >
              Pause
            </button>
          </div>
        </div>

        {/* Listings Table */}
        {filteredListings.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-500">
            No listings currently in this moderation state.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-gray-200 text-gray-500">
                <tr>
                  <th className="py-3 pr-3">
                    <input
                      type="checkbox"
                      aria-label="Select all visible listings"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-gray-300"
                    />
                  </th>
                  <th className="py-3">Listing</th>
                  <th className="py-3">Seller & Quota</th>
                  <th className="py-3">Price</th>
                  <th className="py-3">Moderation State</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredListings.map((item) => {
                  const thumb = getListingDisplayImages(item)[0];
                  const { price } = getListingPriceRange(item);
                  const usage = usageBySellerId.get(item.sellerId);
                  const checked = selectedIds.includes(item._id);
                  return (
                    <tr key={item._id} className="hover:bg-gray-50/70">
                      <td className="py-3 pr-3 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.name}`}
                          checked={checked}
                          onChange={() => toggleRow(item._id)}
                          className="mt-1 h-4 w-4 rounded border-gray-300"
                        />
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={thumb?.url}
                            alt={item.name}
                            className="h-12 w-12 rounded-xl object-cover"
                          />
                          <div>
                            <p className="font-bold text-slate-900">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.category} ·{" "}
                              {item.fulfillmentType.replace("_", " ")} ·{" "}
                              {item.location?.city || "Ethiopia"}
                            </p>
                            {item.moderationReason && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                Note: {item.moderationReason}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3">
                        <p className="font-semibold text-slate-800">
                          {item.seller?.storeName || item.sellerId}
                        </p>
                        {usage && (
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              usage.planTier === "pro"
                                ? "bg-slate-900 text-white"
                                : usage.activeCount >= FREE_PLAN_ACTIVE_LIMIT
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {usage.planTier === "pro"
                              ? "Pro Unlimited"
                              : `Free ${usage.activeCount}/${FREE_PLAN_ACTIVE_LIMIT}`}
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-bold text-slate-900">
                        {formatPrice(price, item.currency || "USD")}
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            item.status === "published"
                              ? "bg-emerald-50 text-emerald-700"
                              : item.moderationStatus === "rejected"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {item.moderationStatus === "rejected"
                            ? "rejected"
                            : item.status === "draft"
                              ? "pending"
                              : item.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {item.status !== "published" && (
                            <button
                              type="button"
                              disabled={bulkModerateMutation.isPending}
                              onClick={() =>
                                void handleModerate([item._id], "approve")
                              }
                              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                          )}
                          {item.moderationStatus !== "rejected" && (
                            <button
                              type="button"
                              disabled={bulkModerateMutation.isPending}
                              onClick={() =>
                                void handleModerate([item._id], "reject")
                              }
                              className="rounded-lg border border-red-200 px-2.5 py-1.5 font-bold text-red-600 hover:bg-red-50"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Immutable Audit Trail */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <HiOutlineClock className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-bold text-gray-900">
            Moderation Audit Trail
          </h2>
        </div>

        <div className="max-h-80 overflow-x-auto overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 text-gray-500">
              <tr>
                <th className="py-2.5">Timestamp</th>
                <th className="py-2.5">Target</th>
                <th className="py-2.5">Action</th>
                <th className="py-2.5">Transition</th>
                <th className="py-2.5">Reason</th>
                <th className="py-2.5">Moderator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {auditLog.map((entry) => (
                <tr key={entry._id}>
                  <td className="whitespace-nowrap py-2.5 text-slate-500">
                    {new Date(entry.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 font-semibold text-slate-900">
                    {entry.targetName}
                    <span className="ml-1 text-[10px] uppercase text-slate-400">
                      ({entry.targetType})
                    </span>
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        entry.action.includes("approve")
                          ? "bg-emerald-50 text-emerald-700"
                          : entry.action.includes("reject")
                            ? "bg-red-50 text-red-700"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {entry.action.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-2.5 font-mono text-slate-600">
                    {entry.previousStatus || "—"} → {entry.nextStatus}
                  </td>
                  <td className="py-2.5 text-slate-700">{entry.reason}</td>
                  <td className="py-2.5 text-slate-500">{entry.actorName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
