import { useState } from "react";
import {
  HiOutlineBolt,
  HiOutlineCheckCircle,
  HiOutlineSparkles,
  HiXMark,
} from "react-icons/hi2";
import { toast } from "sonner";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  BOOST_PACKAGES,
  calculateBoostQuote,
  getBoostPackage,
} from "../../data/monetization.ts";
import { useMonetizationMutations } from "../../hooks/queries/useMonetizationQueries.ts";
import { useModalBehavior } from "../../hooks/useModalBehavior.ts";
import type { Listing } from "../../types/listing.ts";
import type {
  BoostPurchaseRecord,
  BoostTier,
  SellerPlanTier,
} from "../../types/monetization.ts";

export interface BoostListingModalProps {
  listing: Listing | null;
  sellerPlanTier?: SellerPlanTier;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (boost: BoostPurchaseRecord) => void;
  isAdminSale?: boolean;
}

const PAYMENT_OPTIONS: Array<BoostPurchaseRecord["paymentMethod"]> = [
  "Telebirr",
  "CBE Birr",
  "Card",
];

/**
 * Interactive Boost Package purchase dialog supporting Urgent Badge, Top Ad,
 * and VIP Spotlight tiers with duration pricing, projected reach, and Pro 20% discount.
 */
export default function BoostListingModal({
  listing,
  sellerPlanTier = "free",
  isOpen,
  onClose,
  onSuccess,
  isAdminSale = false,
}: BoostListingModalProps) {
  const { formatPrice } = useMarketplace();
  const { purchaseBoostMutation } = useMonetizationMutations();

  const dialogRef = useModalBehavior<HTMLDivElement>({
    isOpen,
    onClose,
  });

  const [selectedTier, setSelectedTier] = useState<BoostTier>("top_ad");
  const [selectedDays, setSelectedDays] = useState<number>(7);
  const [paymentMethod, setPaymentMethod] =
    useState<BoostPurchaseRecord["paymentMethod"]>(
      isAdminSale ? "Admin Credit" : "Telebirr",
    );

  if (!isOpen || !listing) return null;

  const activePackage = getBoostPackage(selectedTier);
  const normalizedDays = activePackage.durations.some(
    (d) => d.days === selectedDays,
  )
    ? selectedDays
    : activePackage.durations[0].days;

  const quote = calculateBoostQuote(selectedTier, normalizedDays, sellerPlanTier);

  const handleSelectTier = (tier: BoostTier) => {
    setSelectedTier(tier);
    const nextPkg = getBoostPackage(tier);
    if (!nextPkg.durations.some((d) => d.days === selectedDays)) {
      setSelectedDays(nextPkg.durations[0].days);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await purchaseBoostMutation.mutateAsync({
        listingId: listing._id,
        tier: selectedTier,
        durationDays: normalizedDays,
        paymentMethod,
      });
      toast.success(
        `${activePackage.name} activated for "${listing.name}" (${normalizedDays} days).`,
      );
      onSuccess?.(result.boost);
      onClose();
    } catch (err) {
      toast.error((err as Error).message || "Could not complete boost purchase.");
    }
  };

  const paymentMethods: Array<BoostPurchaseRecord["paymentMethod"]> = isAdminSale
    ? [...PAYMENT_OPTIONS, "Admin Credit"]
    : PAYMENT_OPTIONS;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="boost-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
              <HiOutlineSparkles className="h-4 w-4" />
              Promote Marketplace Listing
            </p>
            <h2
              id="boost-modal-title"
              className="mt-1 text-xl font-black text-slate-900"
            >
              Boost “{listing.name}”
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Appears in separate Promoted Slots without altering organic filter accuracy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close boost dialog"
            className="rounded-full border border-gray-200 p-2 text-slate-600 hover:border-black hover:text-black"
          >
            <HiXMark className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-6">
          {/* Package Tiers */}
          <fieldset>
            <legend className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              1. Choose Promotion Tier
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {BOOST_PACKAGES.map((pkg) => {
                const selected = pkg.tier === selectedTier;
                return (
                  <button
                    key={pkg.tier}
                    type="button"
                    onClick={() => handleSelectTier(pkg.tier)}
                    aria-pressed={selected}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                      selected
                        ? "border-black bg-amber-50/40 ring-1 ring-black"
                        : "border-gray-200 bg-white hover:border-slate-400"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold text-slate-900">
                          {pkg.name}
                        </span>
                      </div>
                      <span className="mt-1.5 inline-block rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-950">
                        {pkg.reachMultiplierLabel}
                      </span>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {pkg.tagline}
                      </p>
                    </div>
                    <p className="mt-3 text-xs font-semibold text-slate-900">
                      From {formatPrice(pkg.durations[0].priceUsd)}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Duration Picker */}
          <fieldset>
            <legend className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              2. Select Campaign Duration
            </legend>
            <div className="grid grid-cols-3 gap-3">
              {activePackage.durations.map((opt) => {
                const selected = opt.days === normalizedDays;
                const optionQuote = calculateBoostQuote(
                  selectedTier,
                  opt.days,
                  sellerPlanTier,
                );
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setSelectedDays(opt.days)}
                    aria-pressed={selected}
                    className={`rounded-2xl border px-3.5 py-3 text-left transition ${
                      selected
                        ? "border-black bg-black text-white"
                        : "border-gray-200 bg-white text-slate-900 hover:border-slate-400"
                    }`}
                  >
                    <p className="text-xs font-bold uppercase">
                      {opt.days} Days
                    </p>
                    <p className="mt-1 text-base font-black">
                      {formatPrice(optionQuote.finalPriceUsd)}
                    </p>
                    <p
                      className={`text-[11px] ${
                        selected ? "text-gray-300" : "text-slate-500"
                      }`}
                    >
                      +{optionQuote.projectedViewsMin.toLocaleString()}–
                      {optionQuote.projectedViewsMax.toLocaleString()} views
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Payment Method + Projected Impact Summary */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="boost-payment-method"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                3. Settlement Method
              </label>
              <select
                id="boost-payment-method"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as BoostPurchaseRecord["paymentMethod"],
                  )
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
              {sellerPlanTier === "pro" ? (
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <HiOutlineCheckCircle className="h-4 w-4" />
                  Merchant Pro 20% discount applied automatically
                </p>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Merchant Pro sellers receive 20% off all boost tiers.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-500">
                Boost Summary & Reach Estimate
              </p>
              <div className="mt-2.5 space-y-1.5 text-slate-700">
                <div className="flex justify-between">
                  <span>Placement</span>
                  <span className="font-semibold text-slate-900">
                    {activePackage.placementSummary}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Reach</span>
                  <span className="font-semibold text-amber-800">
                    +{quote.projectedViewsMin.toLocaleString()}–
                    {quote.projectedViewsMax.toLocaleString()} views
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Active Until</span>
                  <span className="font-semibold text-slate-900">
                    {new Date(quote.expiresAt).toLocaleDateString()}
                  </span>
                </div>
                {quote.discountUsd > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Pro Discount (20%)</span>
                    <span className="font-semibold">
                      −{formatPrice(quote.discountUsd)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-black text-slate-900">
                  <span>Total Due</span>
                  <span>{formatPrice(quote.finalPriceUsd)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700 hover:border-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={purchaseBoostMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-50"
            >
              <HiOutlineBolt className="h-4 w-4 text-amber-400" />
              {purchaseBoostMutation.isPending
                ? "Activating..."
                : `Pay ${formatPrice(quote.finalPriceUsd)} & Activate Boost`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
