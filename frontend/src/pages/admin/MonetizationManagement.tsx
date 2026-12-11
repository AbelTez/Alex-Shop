import { useMemo, useState } from "react";
import {
  HiOutlineBanknotes,
  HiOutlineBolt,
  HiOutlineCheckCircle,
  HiOutlineScale,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import BoostListingModal from "../../components/Seller/BoostListingModal.tsx";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { useCatalogSnapshotQuery } from "../../hooks/queries/useListingsQueries.ts";
import {
  useMonetizationDashboardQuery,
  useMonetizationMutations,
} from "../../hooks/queries/useMonetizationQueries.ts";
import { useSellersQuery } from "../../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../../hooks/useDocumentMeta.js";
import type { CommissionRuleItem } from "../../types/monetization.ts";

/**
 * Platform Owner Monetization Dashboard (/admin/monetization):
 * - Reconciles Order Commissions, Boost Promotions, and Pro Subscriptions on one ledger
 * - Edits live per-category commission take-rates
 * - Sells & tracks boost packages
 * - Approves or rejects seller withdrawal payout requests
 */
export default function MonetizationManagement() {
  useDocumentMeta({
    title: "Admin · Platform Monetization",
    description:
      "Configure category take-rates, sell boost promotions, approve payouts, and reconcile platform revenue streams.",
    noIndex: true,
  });

  const { formatPrice } = useMarketplace();
  const dashboardQuery = useMonetizationDashboardQuery();
  const catalogQuery = useCatalogSnapshotQuery();
  const sellersQuery = useSellersQuery();
  const {
    updateCommissionRuleMutation,
    resolvePayoutMutation,
  } = useMonetizationMutations();

  const [draftRates, setDraftRates] = useState<Record<string, string>>({});
  const [selectedListingId, setSelectedListingId] = useState<string>("");
  const [boostModalOpen, setBoostModalOpen] = useState(false);
  const [rejectPayoutId, setRejectPayoutId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const publishedListings = useMemo(
    () =>
      (catalogQuery.data?.items || []).filter(
        (item) => item.status === "published",
      ),
    [catalogQuery.data?.items],
  );

  const selectedBoostListing = useMemo(
    () =>
      publishedListings.find((item) => item._id === selectedListingId) ||
      publishedListings[0] ||
      null,
    [publishedListings, selectedListingId],
  );

  const selectedListingSellerTier = useMemo(() => {
    if (!selectedBoostListing) return "free" as const;
    const seller = (sellersQuery.data || []).find(
      (s) => s._id === selectedBoostListing.sellerId,
    );
    return seller?.planTier || "free";
  }, [selectedBoostListing, sellersQuery.data]);

  const handleSaveRule = async (rule: CommissionRuleItem) => {
    const rawPct = draftRates[rule.categoryId];
    const pct = rawPct !== undefined ? Number(rawPct) : rule.rate * 100;
    if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
      toast.error("Commission rate must be between 0% and 50%.");
      return;
    }
    try {
      await updateCommissionRuleMutation.mutateAsync({
        categoryId: rule.categoryId,
        rate: Number((pct / 100).toFixed(4)),
      });
      setDraftRates((prev) => {
        const next = { ...prev };
        delete next[rule.categoryId];
        return next;
      });
      toast.success(`Updated ${rule.categoryName} take-rate to ${pct}%.`);
    } catch (err) {
      toast.error((err as Error).message || "Could not update rate.");
    }
  };

  const handleApprovePayout = async (payoutId: string) => {
    try {
      await resolvePayoutMutation.mutateAsync({
        payoutId,
        status: "paid",
        adminNote: "Approved and settled via Admin Monetization Desk.",
      });
      toast.success(`Payout ${payoutId} marked as Paid.`);
    } catch (err) {
      toast.error((err as Error).message || "Could not settle payout.");
    }
  };

  const handleConfirmRejectPayout = async (payoutId: string) => {
    if (!rejectReason.trim()) {
      toast.error("Enter a rejection reason for the payout log.");
      return;
    }
    try {
      await resolvePayoutMutation.mutateAsync({
        payoutId,
        status: "rejected",
        adminNote: rejectReason.trim(),
      });
      toast.info(`Payout ${payoutId} rejected.`);
      setRejectPayoutId(null);
      setRejectReason("");
    } catch (err) {
      toast.error((err as Error).message || "Could not reject payout.");
    }
  };

  if (dashboardQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-44 animate-pulse rounded-3xl bg-white" />
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  const data = dashboardQuery.data;
  if (!data) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-red-100 bg-red-50 p-6 text-sm text-red-700">
        Unable to load platform monetization data.
      </div>
    );
  }

  const { revenue, commissionRules, boosts, subscriptions, payouts } = data;
  const streamDenominator = Math.max(0.01, revenue.totalPlatformRevenue);
  const commissionPct = Math.round(
    (revenue.commissionRevenue / streamDenominator) * 100,
  );
  const promotionPct = Math.round(
    (revenue.promotionRevenue / streamDenominator) * 100,
  );
  const subscriptionPct = Math.max(0, 100 - commissionPct - promotionPct);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
            Marketplace Economics
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-gray-900">
            Monetization & Revenue Streams
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Reconcile take-rate commissions, boost ad sales, and Pro merchant
            subscriptions in real time.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/moderation"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-gray-800 hover:border-black"
          >
            Moderation Queue →
          </Link>
          <button
            type="button"
            disabled={!selectedBoostListing}
            onClick={() => setBoostModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-40"
          >
            <HiOutlineBolt className="h-4 w-4 text-amber-400" />
            Sell Boost Package
          </button>
        </div>
      </div>

      {/* 3 Revenue Streams + Reconciled Total KPI Cards */}
      <section aria-label="Revenue by stream summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border-2 border-slate-900 bg-slate-900 p-5 text-white">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
            <HiOutlineScale className="h-4 w-4 text-emerald-400" />
            Total Platform Revenue
          </p>
          <p className="mt-2 text-3xl font-black">
            {formatPrice(revenue.totalPlatformRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Across GMV of {formatPrice(revenue.gmv)}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Stream 1 · Commissions
          </p>
          <p className="mt-2 text-3xl font-black text-gray-900">
            {formatPrice(revenue.commissionRevenue)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {revenue.commissionOrderCount} settled/active orders · {commissionPct}% share
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Stream 2 · Promotions
          </p>
          <p className="mt-2 text-3xl font-black text-gray-900">
            {formatPrice(revenue.promotionRevenue)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {revenue.totalBoostPurchases} boosts ({revenue.activeBoostCount} active) ·{" "}
            {promotionPct}% share
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            Stream 3 · Subscriptions
          </p>
          <p className="mt-2 text-3xl font-black text-gray-900">
            {formatPrice(revenue.subscriptionRevenue)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {revenue.proSellerCount} Pro / {revenue.freeSellerCount} Free sellers ·{" "}
            {subscriptionPct}% share
          </p>
        </div>
      </section>

      {/* Proportional Revenue Mix Bar + Reconciliation Proof */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Revenue Stream Mix & Reconciliation
            </h2>
            <p className="text-xs text-gray-500">
              Commissions ({formatPrice(revenue.commissionRevenue)}) + Promotions (
              {formatPrice(revenue.promotionRevenue)}) + Subscriptions (
              {formatPrice(revenue.subscriptionRevenue)}) ={" "}
              <strong className="text-gray-900">
                {formatPrice(revenue.totalPlatformRevenue)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Commissions ({commissionPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Promotions ({promotionPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              Subscriptions ({subscriptionPct}%)
            </span>
          </div>
        </div>

        <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className="bg-emerald-500 transition-all"
            style={{ width: `${commissionPct}%` }}
            title={`Commissions: ${commissionPct}%`}
          />
          <div
            className="bg-amber-500 transition-all"
            style={{ width: `${promotionPct}%` }}
            title={`Promotions: ${promotionPct}%`}
          />
          <div
            className="bg-indigo-600 transition-all"
            style={{ width: `${subscriptionPct}%` }}
            title={`Subscriptions: ${subscriptionPct}%`}
          />
        </div>
      </section>

      {/* Main Split: Category Commission Rules + Boost Sales */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Category Commission Rules Table */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-bold text-gray-900">
              Category Commission Take-Rates
            </h2>
            <p className="text-xs text-gray-500">
              Updates apply immediately to multi-vendor checkout splitting and
              subsequent seller net payouts.
            </p>
          </div>

          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 text-gray-500">
                <tr>
                  <th className="py-2.5">Category</th>
                  <th className="py-2.5">Flow</th>
                  <th className="py-2.5">Default</th>
                  <th className="py-2.5">Take-Rate (%)</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {commissionRules.map((rule) => {
                  const currentPctString =
                    draftRates[rule.categoryId] ??
                    String(Number((rule.rate * 100).toFixed(2)));
                  return (
                    <tr key={rule.categoryId}>
                      <td className="py-2.5 font-semibold text-gray-900">
                        {rule.categoryName}
                        <span className="ml-1.5 font-mono text-[10px] text-gray-400">
                          {rule.categoryId}
                        </span>
                      </td>
                      <td className="py-2.5 capitalize text-gray-500">
                        {rule.fulfillmentType.replace("_", " ")}
                      </td>
                      <td className="py-2.5 text-gray-500">
                        {Math.round(rule.defaultRate * 100)}%
                      </td>
                      <td className="py-2.5">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="50"
                          aria-label={`Commission percentage for ${rule.categoryName}`}
                          value={currentPctString}
                          onChange={(e) =>
                            setDraftRates((prev) => ({
                              ...prev,
                              [rule.categoryId]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-lg border border-gray-300 px-2 py-1 font-semibold text-gray-900"
                        />
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={updateCommissionRuleMutation.isPending}
                          onClick={() => void handleSaveRule(rule)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-black disabled:opacity-40"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Sell Boost Desk + Boost Purchases List */}
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-bold text-gray-900">
              <HiOutlineSparkles className="h-4 w-4 text-amber-600" />
              Boost Campaigns Desk
            </h2>
            <p className="text-xs text-gray-500">
              Assign Urgent, Top Ad, or VIP Spotlight packages directly on
              behalf of a merchant.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-gray-200 bg-slate-50 p-4 text-xs">
            <label
              htmlFor="admin-boost-listing-select"
              className="block font-bold text-slate-700"
            >
              Select Published Listing to Boost
            </label>
            <select
              id="admin-boost-listing-select"
              value={selectedBoostListing?._id || ""}
              onChange={(e) => setSelectedListingId(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {publishedListings.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name} ({item.category})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedBoostListing}
              onClick={() => setBoostModalOpen(true)}
              className="w-full rounded-xl bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-40"
            >
              Configure & Sell Boost
            </button>
          </div>

          <div className="max-h-64 space-y-2.5 overflow-y-auto">
            {boosts.map((bst) => (
              <div
                key={bst._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">
                    {bst.listingName}
                  </p>
                  <p className="text-slate-500">
                    {bst.sellerName} · {bst.tier.replace("_", " ").toUpperCase()} (
                    {bst.durationDays}d) · {bst.paymentMethod}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold text-emerald-700">
                    {formatPrice(bst.amountPaid)}
                  </p>
                  <p className="text-[10px] uppercase text-slate-400">
                    {bst.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Payout Approvals & Subscriptions Ledger */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Seller Payout Approvals */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold text-gray-900">
                <HiOutlineBanknotes className="h-4 w-4 text-emerald-600" />
                Seller Payout Approvals
              </h2>
              <p className="text-xs text-gray-500">
                {revenue.pendingPayoutsCount} pending request(s) totaling{" "}
                {formatPrice(revenue.pendingPayoutsTotal)} ·{" "}
                {formatPrice(revenue.settledPayoutsTotal)} already paid out
              </p>
            </div>
          </div>

          {payouts.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              No withdrawal requests yet.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {payouts.map((pay) => (
                <div
                  key={pay._id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {pay.sellerName} ·{" "}
                      <span className="font-mono text-emerald-700">
                        {formatPrice(pay.amount)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {pay.methodType.toUpperCase()} · {pay.accountName} (
                      {pay.accountNumber})
                      {pay.payoutReference ? ` · Ref: ${pay.payoutReference}` : ""}
                    </p>
                    {pay.adminNote && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Note: {pay.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                    {pay.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={resolvePayoutMutation.isPending}
                          onClick={() => void handleApprovePayout(pay._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                        >
                          <HiOutlineCheckCircle className="h-3.5 w-3.5" />
                          Approve & Pay
                        </button>
                        {rejectPayoutId === pay._id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              aria-label="Payout rejection reason"
                              placeholder="Reason"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              className="w-36 rounded-lg border border-gray-300 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void handleConfirmRejectPayout(pay._id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1 font-bold text-white"
                            >
                              Confirm
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectPayoutId(pay._id);
                              setRejectReason("");
                            }}
                            className="rounded-lg border border-red-200 px-3 py-1.5 font-bold text-red-600 hover:bg-red-50"
                          >
                            Reject
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Merchant Pro Subscriptions */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-gray-900">
            Merchant Plan Subscriptions
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Pro subscribers unlocking unlimited listings and 20% boost savings.
          </p>

          <div className="mt-4 divide-y divide-gray-100">
            {subscriptions.map((sub) => (
              <div
                key={sub._id}
                className="flex items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{sub.sellerName}</p>
                  <p className="text-slate-500">
                    Merchant {sub.planTier.toUpperCase()} ({sub.billingCycle}) ·{" "}
                    {sub.paymentMethod}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-indigo-700">
                    {formatPrice(sub.amountPaid)}
                  </p>
                  <p className="text-[10px] uppercase text-slate-400">
                    {sub.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <BoostListingModal
        listing={selectedBoostListing}
        sellerPlanTier={selectedListingSellerTier}
        isAdminSale
        isOpen={boostModalOpen}
        onClose={() => setBoostModalOpen(false)}
      />
    </div>
  );
}
