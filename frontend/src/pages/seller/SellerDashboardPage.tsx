import { useMemo, useState } from "react";
import {
  HiOutlineBanknotes,
  HiOutlineBolt,
  HiOutlineBuildingStorefront,
  HiOutlineCalendarDays,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckBadge,
  HiOutlineClipboardDocumentList,
  HiOutlineEye,
  HiOutlinePlus,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import ListingChatDrawer from "../../components/Chat/ListingChatDrawer.tsx";
import BoostListingModal from "../../components/Seller/BoostListingModal.tsx";
import SellerUpgradeModal from "../../components/Seller/SellerUpgradeModal.tsx";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  FREE_PLAN_ACTIVE_LIMIT,
  isBoostCurrentlyActive,
} from "../../data/monetization.ts";
import {
  useChatMutations,
  useChatThreadsQuery,
} from "../../hooks/queries/useChatQueries.ts";
import { useListingMutations } from "../../hooks/queries/useListingsQueries.ts";
import { useMonetizationMutations } from "../../hooks/queries/useMonetizationQueries.ts";
import { useOrderMutations } from "../../hooks/queries/useOrdersQueries.ts";
import {
  useMySellerProfileQuery,
  useSellerDashboardQuery,
  useSellerMutations,
  useSellersQuery,
} from "../../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../../hooks/useDocumentMeta.js";
import type { Listing, ListingStatus } from "../../types/listing.ts";
import {
  getListingDisplayImages,
  getListingPriceRange,
} from "../../utils/listingHelpers.ts";

type DashboardTab =
  | "listings"
  | "orders"
  | "offers"
  | "bookings"
  | "ledger";

const VERIFICATION_BANNER: Record<
  string,
  { label: string; style: string }
> = {
  verified: {
    label: "Verified Storefront",
    style: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  pending_review: {
    label: "Verification Pending Review",
    style: "border-amber-200 bg-amber-50 text-amber-900",
  },
  rejected: {
    label: "Action Required — Verification Returned",
    style: "border-red-200 bg-red-50 text-red-900",
  },
  draft: {
    label: "Draft Store Profile",
    style: "border-slate-200 bg-slate-100 text-slate-800",
  },
};

export default function SellerDashboardPage() {
  useDocumentMeta({
    title: "Seller Dashboard",
    description:
      "Manage marketplace listings, vendor sub-orders, bookings, and reconciled payouts.",
    noIndex: true,
  });

  const { user, isAdmin } = useAuth();
  const { formatPrice } = useMarketplace();
  const allSellersQuery = useSellersQuery();
  const mySellerQuery = useMySellerProfileQuery(user?._id);
  const { subOrderStatusMutation } = useSellerMutations();
  const { updateListingMutation, deleteListingMutation } = useListingMutations();
  const { requestPayoutMutation } = useMonetizationMutations();
  const { transitionEscrowMutation } = useOrderMutations();

  const [selectedStoreSlug, setSelectedStoreSlug] = useState<string>("");
  const [activeTab, setActiveTab] = useState<DashboardTab>("listings");
  const [statusFilter, setStatusFilter] = useState<"all" | ListingStatus>("all");
  const [boostTarget, setBoostTarget] = useState<Listing | null>(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeHitCap, setUpgradeHitCap] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [handoffPins, setHandoffPins] = useState<Record<string, string>>({});
  const [sellerChatThreadId, setSellerChatThreadId] = useState<string | null>(
    null,
  );
  const { openThreadMutation } = useChatMutations();

  const activeTargetIdOrSlug =
    selectedStoreSlug ||
    mySellerQuery.data?.slug ||
    (isAdmin ? "rabbit-flagship" : allSellersQuery.data?.[0]?.slug) ||
    "";

  const dashboardQuery = useSellerDashboardQuery(
    activeTargetIdOrSlug || undefined,
  );
  const data = dashboardQuery.data;
  const sellerThreadsQuery = useChatThreadsQuery(
    data?.seller?._id ? { sellerId: data.seller._id } : {},
  );

  const filteredListings = useMemo(() => {
    const items = data?.listings || [];
    if (statusFilter === "all") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [data?.listings, statusFilter]);

  const handleToggleListingStatus = async (
    listingId: string,
    currentStatus: ListingStatus,
  ) => {
    const nextStatus = currentStatus === "published" ? "draft" : "published";
    try {
      await updateListingMutation.mutateAsync({
        id: listingId,
        updates: { status: nextStatus },
      });
      toast.success(`Listing status updated to ${nextStatus}.`);
    } catch (err) {
      const apiErr = err as Error & { code?: string; status?: number };
      if (apiErr.code === "PLAN_LIMIT_REACHED" || apiErr.status === 402) {
        setUpgradeHitCap(true);
        setUpgradeModalOpen(true);
        return;
      }
      toast.error(apiErr.message || "Could not update listing status.");
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.seller) return;
    const numericAmount = Number(withdrawAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a withdrawal amount greater than $0.");
      return;
    }
    try {
      await requestPayoutMutation.mutateAsync({
        sellerId: data.seller._id,
        amount: numericAmount,
        note: withdrawNote.trim() || undefined,
      });
      toast.success("Withdrawal request submitted for admin approval.");
      setWithdrawAmount("");
      setWithdrawNote("");
    } catch (err) {
      toast.error((err as Error).message || "Could not submit payout request.");
    }
  };

  const handleDeleteListing = async (listingId: string, name: string) => {
    try {
      await deleteListingMutation.mutateAsync(listingId);
      toast.info(`Deleted ${name}.`);
    } catch (err) {
      toast.error((err as Error).message || "Could not delete listing.");
    }
  };

  const handleAdvanceSubOrder = async (
    parentOrderId: string,
    subOrderId: string,
    nextStatus: string,
  ) => {
    try {
      await subOrderStatusMutation.mutateAsync({
        orderId: parentOrderId,
        subOrderId,
        status: nextStatus,
      });
      toast.success(`Shipment ${subOrderId} marked as ${nextStatus}.`);
    } catch (err) {
      toast.error((err as Error).message || "Could not update shipment.");
    }
  };

  const handleVerifyHandoffPin = async (
    event: React.FormEvent,
    parentOrderId: string,
  ) => {
    event.preventDefault();
    const rawPin = handoffPins[parentOrderId] || "";
    if (!rawPin.trim()) {
      toast.error("Enter the buyer's 6-digit handoff PIN or QR token.");
      return;
    }
    try {
      await transitionEscrowMutation.mutateAsync({
        orderId: parentOrderId,
        action: "verify_handoff",
        pin: rawPin.trim(),
        actorName: data?.seller?.storeName || "Merchant",
      });
      setHandoffPins((prev) => ({ ...prev, [parentOrderId]: "" }));
      toast.success(
        `Handoff PIN verified — Escrow released for Order #${parentOrderId}!`,
      );
    } catch (err) {
      toast.error((err as Error).message || "Invalid buyer handoff PIN.");
    }
  };

  if (dashboardQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-72 animate-pulse rounded-3xl bg-gray-100" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <HiOutlineBuildingStorefront className="mx-auto h-12 w-12 text-slate-400" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          No seller store found
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Open your merchant storefront to start listing goods or bookable
          services.
        </p>
        <Link
          to="/become-seller"
          className="mt-6 inline-block rounded-full bg-black px-6 py-2.5 text-xs font-bold uppercase tracking-wide text-white"
        >
          Become a Seller
        </Link>
      </div>
    );
  }

  const { seller, subOrders, offers, bookings, metrics } = data;
  const planTier = data.planUsage?.planTier || seller.planTier || "free";
  const activeCount = data.planUsage?.activeListingCount ?? metrics.publishedCount;
  const activeLimit = data.planUsage?.activeListingLimit ?? (planTier === "pro" ? null : FREE_PLAN_ACTIVE_LIMIT);
  const payoutSummary = data.payoutSummary || {
    netEarnings: metrics.netEarnings,
    paidOutAmount: 0,
    pendingPayoutAmount: 0,
    availableBalance: metrics.netEarnings,
  };
  const payoutRequests = data.payoutRequests || [];
  const verBanner =
    VERIFICATION_BANNER[seller.verificationStatus] || VERIFICATION_BANNER.draft;

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        {/* Header & Reviewer Store Switcher */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
              Merchant Command Center
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight text-slate-900">
              {seller.storeName}
              {seller.verificationStatus === "verified" && (
                <HiOutlineCheckBadge className="h-7 w-7 text-emerald-600" />
              )}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Public Storefront:{" "}
              <Link
                to={`/store/${seller.slug}`}
                className="font-semibold text-blue-700 underline underline-offset-2"
              >
                /store/{seller.slug}
              </Link>{" "}
              · Payout: {seller.payoutMethod.type.toUpperCase()} (
              {seller.payoutMethod.accountNumber})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {allSellersQuery.data && allSellersQuery.data.length > 1 && (
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <span>View Store:</span>
                <select
                  aria-label="Switch active seller dashboard"
                  value={seller.slug}
                  onChange={(e) => setSelectedStoreSlug(e.target.value)}
                  className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {allSellersQuery.data.map((s) => (
                    <option key={s._id} value={s.slug}>
                      {s.storeName} ({s.verificationStatus})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <Link
              to="/seller/leads"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-indigo-950 transition hover:border-black"
            >
              Buyer Leads
            </Link>

            <Link
              to="/seller/listings/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800"
            >
              <HiOutlinePlus className="h-4 w-4" />
              New Listing
            </Link>
          </div>
        </div>

        {/* Verification & Plan Tier Alert Banners */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-xs ${verBanner.style}`}
          >
            <div>
              <p className="font-bold uppercase tracking-wide">{verBanner.label}</p>
              {seller.verificationReason && (
                <p className="mt-0.5 opacity-85">{seller.verificationReason}</p>
              )}
            </div>
            <Link
              to="/become-seller"
              className="rounded-lg border border-black/20 bg-white px-3 py-1.5 font-bold text-slate-900 hover:border-black"
            >
              Edit Store & Verification
            </Link>
          </div>

          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-xs ${
              planTier === "pro"
                ? "border-slate-800 bg-slate-900 text-white"
                : activeLimit !== null && activeCount >= activeLimit
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-gray-200 bg-white text-slate-800"
            }`}
          >
            <div>
              <p className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide">
                <HiOutlineSparkles className="h-4 w-4 text-amber-400" />
                {planTier === "pro"
                  ? "Merchant Pro Plan"
                  : `Starter Free Plan · ${activeCount} / ${activeLimit} active slots`}
              </p>
              <p className="mt-0.5 opacity-85">
                {planTier === "pro"
                  ? "Unlimited listings · 20% off boost campaigns · priority review"
                  : "Upgrade to Merchant Pro for unlimited active listings & 20% boost discount."}
              </p>
            </div>
            {planTier !== "pro" && (
              <button
                type="button"
                onClick={() => {
                  setUpgradeHitCap(false);
                  setUpgradeModalOpen(true);
                }}
                className="rounded-lg bg-black px-3.5 py-2 font-bold uppercase tracking-wide text-white hover:bg-gray-800"
              >
                Upgrade to Pro
              </button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <HiOutlineClipboardDocumentList className="h-4 w-4" />
              Listings
            </p>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {metrics.publishedCount}{" "}
              <span className="text-sm font-medium text-slate-400">
                live / {metrics.draftCount} draft
              </span>
            </p>
            <p className="mt-1 text-xs text-amber-700">
              {data.activeBoosts?.length || 0} promoted boost campaign(s) live
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <HiOutlineEye className="h-4 w-4" />
              Engagement
            </p>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {metrics.totalViews.toLocaleString()}{" "}
              <span className="text-sm font-medium text-slate-400">views</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.totalSaves} saves · {metrics.totalContacts} buyer inquiries
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <HiOutlineCalendarDays className="h-4 w-4" />
              Orders & Bookings
            </p>
            <p className="mt-2 text-3xl font-black text-slate-900">
              {subOrders.length + metrics.bookingCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {subOrders.length} sub-orders · {metrics.bookingCount} bookings
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <HiOutlineBanknotes className="h-4 w-4" />
              Net Seller Payout
            </p>
            <p className="mt-2 text-3xl font-black text-emerald-950">
              {formatPrice(metrics.netEarnings)}
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              Gross {formatPrice(metrics.grossSales)} − Fee{" "}
              {formatPrice(metrics.totalCommission)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Seller dashboard sections"
          className="flex flex-wrap gap-2 border-b border-gray-200 pb-3"
        >
          {(
            [
              { id: "listings", label: `Listings (${data.listings.length})` },
              { id: "orders", label: `Sub-Orders (${subOrders.length})` },
              { id: "offers", label: `Offers & Inquiries (${offers.length})` },
              { id: "bookings", label: `Bookings (${bookings.length})` },
              { id: "ledger", label: "Earnings Ledger" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${
                activeTab === tab.id
                  ? "bg-black text-white"
                  : "bg-white text-slate-600 hover:text-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Listings by Status */}
        {activeTab === "listings" && (
          <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Your Marketplace Listings
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(["all", "published", "draft", "paused"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                      statusFilter === st
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredListings.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No listings in this status yet.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredListings.map((item) => {
                  const thumb = getListingDisplayImages(item)[0];
                  const { price } = getListingPriceRange(item);
                  return (
                    <div
                      key={item._id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={thumb?.url}
                          alt={item.name}
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                        <div>
                          <Link
                            to={`/product/${item._id}`}
                            className="font-bold text-slate-900 hover:underline"
                          >
                            {item.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {item.category} · {item.fulfillmentType.replace("_", " ")} ·{" "}
                            {formatPrice(price, item.currency || "USD")}
                          </p>
                          {isBoostCurrentlyActive(item.activeBoost) && item.activeBoost && (
                            <p className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-950">
                              <HiOutlineBolt className="h-3 w-3 text-amber-600" />
                              {item.activeBoost.label} until{" "}
                              {new Date(item.activeBoost.expiresAt).toLocaleDateString()}
                            </p>
                          )}
                          {item.moderationStatus === "rejected" && item.moderationReason && (
                            <p className="mt-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700">
                              Returned by moderation: {item.moderationReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            item.status === "published"
                              ? "bg-emerald-50 text-emerald-700"
                              : item.moderationStatus === "rejected"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {item.moderationStatus === "rejected"
                            ? "rejected"
                            : item.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBoostTarget(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950 hover:border-amber-500"
                        >
                          <HiOutlineBolt className="h-3.5 w-3.5 text-amber-600" />
                          {isBoostCurrentlyActive(item.activeBoost) ? "Extend Boost" : "Boost"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleListingStatus(item._id, item.status)
                          }
                          className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-black"
                        >
                          {item.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                        <Link
                          to={`/seller/listings/${item._id}/edit`}
                          className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-black"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteListing(item._id, item.name)
                          }
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Vendor Sub-Orders */}
        {activeTab === "orders" && (
          <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Merchant Sub-Orders & Fulfillment
            </h2>
            {subOrders.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No customer orders assigned to this merchant yet.
              </p>
            ) : (
              <div className="space-y-3">
                {subOrders.map((sub) => (
                  <div
                    key={sub._id}
                    className="space-y-3 rounded-2xl border border-gray-200 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-mono font-bold text-slate-900">
                          {sub._id}{" "}
                          <span className="font-sans font-normal text-slate-500">
                            (Order #{sub.parentOrderId})
                          </span>
                        </p>
                        <p className="mt-1 text-slate-600">
                          Buyer: {sub.customerEmail} · {sub.items.length} line item(s) ·
                          Tracking: <span className="font-mono">{sub.trackingNumber}</span>
                        </p>
                        {sub.diasporaRecipient && (
                          <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-[11px] text-indigo-950">
                            <span className="rounded bg-indigo-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                              Diaspora USD Gift
                            </span>
                            <span>
                              Deliver to{" "}
                              <strong>{sub.diasporaRecipient.recipientName}</strong>
                              {sub.diasporaRecipient.recipientRelationship
                                ? ` (${sub.diasporaRecipient.recipientRelationship})`
                                : ""}{" "}
                              ·{" "}
                              <span className="font-mono font-semibold">
                                {sub.diasporaRecipient.recipientPhone}
                              </span>{" "}
                              ·{" "}
                              {sub.diasporaRecipient.recipientSubCity
                                ? `${sub.diasporaRecipient.recipientSubCity}, `
                                : ""}
                              {sub.diasporaRecipient.recipientCity}
                            </span>
                          </div>
                        )}
                        <p className="mt-1 font-medium text-emerald-700">
                          Net Payout: {formatPrice(sub.sellerNetPayout)} (Gross{" "}
                          {formatPrice(sub.discountedSubtotal)} − Fee{" "}
                          {formatPrice(sub.platformCommission)})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {sub.parentEscrowStatus && (
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase ${
                              sub.parentEscrowStatus === "released"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : sub.parentEscrowStatus === "held"
                                  ? "border-amber-200 bg-amber-50 text-amber-900"
                                  : "border-slate-200 bg-slate-100 text-slate-700"
                            }`}
                          >
                            Escrow {sub.parentEscrowStatus}
                            {sub.handoffVerifiedAt ? " · PIN Verified" : ""}
                          </span>
                        )}

                        <select
                          aria-label={`Status for sub-order ${sub._id}`}
                          value={sub.status}
                          onChange={(e) =>
                            void handleAdvanceSubOrder(
                              sub.parentOrderId,
                              sub._id,
                              e.target.value,
                            )
                          }
                          className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold"
                        >
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                      </div>
                    </div>

                    {(sub.parentEscrowStatus === "held" ||
                      sub.parentEscrowStatus === "disputed") && (
                      <form
                        onSubmit={(e) =>
                          void handleVerifyHandoffPin(e, sub.parentOrderId)
                        }
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2.5"
                      >
                        <span className="text-[11px] font-semibold text-emerald-950">
                          Confirm physical pickup / delivery with buyer&apos;s 6-digit PIN:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={48}
                            aria-label={`Buyer handoff PIN for order ${sub.parentOrderId}`}
                            value={handoffPins[sub.parentOrderId] || ""}
                            onChange={(e) =>
                              setHandoffPins((prev) => ({
                                ...prev,
                                [sub.parentOrderId]: e.target.value,
                              }))
                            }
                            placeholder="e.g. 482913"
                            className="w-40 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-black focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={transitionEscrowMutation.isPending}
                            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white transition hover:bg-emerald-800 disabled:opacity-50"
                          >
                            Verify PIN &amp; Release
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Offers & Contacts */}
        {activeTab === "offers" && (
          <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Buyer Offers & Negotiation Threads
              </h2>
              <Link
                to="/messages"
                className="text-xs font-bold text-blue-700 hover:underline"
              >
                Open Full Messages Inbox →
              </Link>
            </div>
            {(sellerThreadsQuery.data || []).length === 0 && offers.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No direct offers received yet. Buyers submit offers on your
                classified listings.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {(sellerThreadsQuery.data || [])
                  .filter((t) => t.sellerId === seller._id)
                  .map((thread) => (
                    <div
                      key={thread._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {thread.listingName} ·{" "}
                          <span className="font-normal text-slate-600">
                            with {thread.buyerName}
                          </span>
                        </p>
                        <p className="mt-0.5 text-slate-600">
                          {thread.lastMessagePreview}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          {thread.status.replace("_", " ")}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSellerChatThreadId(thread._id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-1.5 font-bold text-white hover:bg-gray-800"
                        >
                          <HiOutlineChatBubbleLeftRight className="h-3.5 w-3.5" />
                          Respond in Chat
                        </button>
                      </div>
                    </div>
                  ))}
                {offers.map((offer) => (
                  <div
                    key={offer._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {offer.listingName}
                      </p>
                      <p className="text-xs text-slate-600">
                        From {offer.buyerName} ({offer.buyerEmail})
                        {offer.amount
                          ? ` · Offer: ${offer.currency} ${offer.amount.toLocaleString()}`
                          : " · Question"}
                      </p>
                      {offer.message && (
                        <p className="mt-1 text-xs italic text-slate-500">
                          &ldquo;{offer.message}&rdquo;
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={openThreadMutation.isPending}
                      onClick={async () => {
                        const thread = await openThreadMutation.mutateAsync({
                          listingId: offer.listingId,
                          buyerName: offer.buyerName,
                          buyerEmail: offer.buyerEmail,
                        });
                        setSellerChatThreadId(thread._id);
                      }}
                      className="rounded-xl border border-gray-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-black"
                    >
                      Open Offer Thread
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Bookings */}
        {activeTab === "bookings" && (
          <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Service Booking Requests
            </h2>
            {bookings.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No service appointments scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {bookings.map((b) => (
                  <div
                    key={b._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {b._id} · {b.listingName}
                      </p>
                      <p className="text-xs text-slate-600">
                        {b.slot} · {b.serviceArea} · Customer: {b.customerName} (
                        {b.customerPhone})
                      </p>
                      {b.notes && (
                        <p className="mt-1 text-xs text-slate-500">
                          Notes: {b.notes}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase text-blue-800">
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Reconciled Earnings Ledger & Payout Withdrawals */}
        {activeTab === "ledger" && (
          <div className="space-y-6 rounded-3xl border border-gray-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Earnings Ledger (Gross − Platform Fee = Net Payout)
                </h2>
                <p className="text-xs text-slate-500">
                  Payout destination: {seller.payoutMethod.type.toUpperCase()} ·{" "}
                  {seller.payoutMethod.accountName} (
                  {seller.payoutMethod.accountNumber})
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900">
                Available Balance: {formatPrice(payoutSummary.availableBalance)}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-gray-100 bg-slate-50 p-3.5 text-xs">
                <p className="font-semibold text-slate-500">Lifetime Net</p>
                <p className="mt-1 text-lg font-black text-slate-900">
                  {formatPrice(payoutSummary.netEarnings)}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-slate-50 p-3.5 text-xs">
                <p className="font-semibold text-slate-500">Paid Out</p>
                <p className="mt-1 text-lg font-black text-emerald-700">
                  {formatPrice(payoutSummary.paidOutAmount)}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-slate-50 p-3.5 text-xs">
                <p className="font-semibold text-slate-500">Pending Review</p>
                <p className="mt-1 text-lg font-black text-amber-700">
                  {formatPrice(payoutSummary.pendingPayoutAmount)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
                <p className="font-semibold text-emerald-800">Available to Withdraw</p>
                <p className="mt-1 text-lg font-black text-emerald-950">
                  {formatPrice(payoutSummary.availableBalance)}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleRequestWithdrawal(e)}
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
            >
              <div>
                <label
                  htmlFor="seller-withdraw-amount"
                  className="mb-1 block font-bold text-slate-700"
                >
                  Withdrawal Amount (USD)
                </label>
                <input
                  id="seller-withdraw-amount"
                  type="number"
                  step="0.01"
                  min="1"
                  max={payoutSummary.availableBalance}
                  placeholder={payoutSummary.availableBalance.toFixed(2)}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-44 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div className="grow">
                <label
                  htmlFor="seller-withdraw-note"
                  className="mb-1 block font-bold text-slate-700"
                >
                  Transfer Note (optional)
                </label>
                <input
                  id="seller-withdraw-note"
                  type="text"
                  placeholder="Weekly settlement batch"
                  value={withdrawNote}
                  onChange={(e) => setWithdrawNote(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={
                  requestPayoutMutation.isPending ||
                  payoutSummary.availableBalance <= 0
                }
                className="rounded-xl bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-40"
              >
                {requestPayoutMutation.isPending
                  ? "Submitting..."
                  : `Request ${seller.payoutMethod.type.toUpperCase()} Payout`}
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-slate-400">
                    <th className="py-2.5">Sub-Order</th>
                    <th className="py-2.5">Date</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5 text-right">Gross Items</th>
                    <th className="py-2.5 text-right">Fee Rate</th>
                    <th className="py-2.5 text-right">Platform Fee</th>
                    <th className="py-2.5 text-right">Net Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {subOrders.map((sub) => (
                    <tr key={sub._id}>
                      <td className="py-3 font-mono font-semibold text-slate-900">
                        {sub._id}
                      </td>
                      <td className="py-3 text-slate-500">
                        {new Date(sub.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 font-medium text-slate-700">
                        {sub.status}
                      </td>
                      <td className="py-3 text-right font-medium">
                        {formatPrice(sub.discountedSubtotal)}
                      </td>
                      <td className="py-3 text-right text-slate-500">
                        {Math.round(sub.commissionRate * 100)}%
                      </td>
                      <td className="py-3 text-right text-red-600">
                        -{formatPrice(sub.platformCommission)}
                      </td>
                      <td className="py-3 text-right font-bold text-emerald-700">
                        {formatPrice(sub.sellerNetPayout)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {payoutRequests.length > 0 && (
              <div className="border-t border-gray-200 pt-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  Withdrawal Requests
                </h3>
                <div className="divide-y divide-gray-100">
                  {payoutRequests.map((pay) => (
                    <div
                      key={pay._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-slate-900">
                          {pay._id} · {formatPrice(pay.amount)} via{" "}
                          {pay.methodType.toUpperCase()}
                        </p>
                        <p className="text-slate-500">
                          Requested {new Date(pay.requestedAt).toLocaleDateString()}
                          {pay.payoutReference ? ` · Ref: ${pay.payoutReference}` : ""}
                          {pay.adminNote ? ` · ${pay.adminNote}` : ""}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          pay.status === "paid" || pay.status === "approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : pay.status === "rejected"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {pay.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <BoostListingModal
        listing={boostTarget}
        sellerPlanTier={planTier}
        isOpen={Boolean(boostTarget)}
        onClose={() => setBoostTarget(null)}
      />

      <SellerUpgradeModal
        isOpen={upgradeModalOpen}
        sellerId={seller._id}
        storeName={seller.storeName}
        activeCount={activeCount}
        limit={activeLimit ?? FREE_PLAN_ACTIVE_LIMIT}
        hitCapReason={upgradeHitCap}
        onClose={() => setUpgradeModalOpen(false)}
      />

      <ListingChatDrawer
        threadId={sellerChatThreadId}
        initialRole="seller"
        isOpen={Boolean(sellerChatThreadId)}
        onClose={() => setSellerChatThreadId(null)}
      />
    </div>
  );
}
