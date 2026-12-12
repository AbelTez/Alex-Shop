import { useState } from "react";
import { awaitTradeWavePayment, chargeTradeWave } from "../../lib/tradewave";

/**
 * The fee payment's order id, which is also its Trade Wave idempotency key.
 *
 * Outside the component because it reads the clock: the same fee attempted
 * twice must not be charged twice, and a stable-per-attempt id is what Trade
 * Wave uses to refuse the second one.
 */
function buildUpgradeOrderId(sellerId: string, billingCycle: string) {
  const stamp = Date.now().toString(36).toUpperCase();
  return `PRO-${sellerId}-${billingCycle}-${stamp}`;
}
import {
  HiOutlineCheckBadge,
  HiOutlineCheckCircle,
  HiOutlineSparkles,
  HiXMark,
} from "react-icons/hi2";
import { toast } from "sonner";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  calculatePlanUpgradeQuote,
  FREE_PLAN_ACTIVE_LIMIT,
  SELLER_PLANS,
} from "../../data/monetization.ts";
import { useMonetizationMutations } from "../../hooks/queries/useMonetizationQueries.ts";
import { useModalBehavior } from "../../hooks/useModalBehavior.ts";
import type {
  SellerPlanBillingCycle,
  SubscriptionRecord,
} from "../../types/monetization.ts";

export interface SellerUpgradeModalProps {
  isOpen: boolean;
  sellerId: string;
  storeName: string;
  activeCount: number;
  limit?: number;
  hitCapReason?: boolean;
  onClose: () => void;
  onUpgraded?: () => void;
  onSaveAsDraftInstead?: () => void;
}

/**
 * Designed seller paywall and Merchant Pro upgrade surface.
 * Explains exact Free-tier quota usage, protects unsaved listing drafts, and
 * offers Monthly/Annual Ethiopian payment methods without dead-end friction.
 */
export default function SellerUpgradeModal({
  isOpen,
  sellerId,
  storeName,
  activeCount,
  limit = FREE_PLAN_ACTIVE_LIMIT,
  hitCapReason = false,
  onClose,
  onUpgraded,
  onSaveAsDraftInstead,
}: SellerUpgradeModalProps) {
  const { formatPrice } = useMarketplace();
  const { upgradeSellerPlanMutation } = useMonetizationMutations();

  const dialogRef = useModalBehavior<HTMLDivElement>({
    isOpen,
    onClose,
  });

  const [billingCycle, setBillingCycle] =
    useState<SellerPlanBillingCycle>("monthly");
  const [paymentMethod, setPaymentMethod] =
    useState<SubscriptionRecord["paymentMethod"]>("Telebirr");
  // Taking the fee through Trade Wave: the seller approves on their handset,
  // so the only thing this needs from them is the number.
  const [payWithTradeWave, setPayWithTradeWave] = useState(false);
  const [tradeWavePhone, setTradeWavePhone] = useState("");
  const [tradeWaveBusy, setTradeWaveBusy] = useState("");

  if (!isOpen) return null;

  const quote = calculatePlanUpgradeQuote(billingCycle);
  const quotaRatio = Math.min(100, Math.round((activeCount / limit) * 100));

  const handleUpgrade = async () => {
    try {
      // THE FEE IS TAKEN BEFORE THE PLAN CHANGES. If Trade Wave declines, the
      // mutation below never runs, so a seller cannot end up on Pro without
      // having paid for it.
      if (payWithTradeWave) {
        const phone = tradeWavePhone.trim();
        if (!/^0\d{9}$/.test(phone)) {
          toast.error("Enter the seller's phone as 10 digits, e.g. 0911220000.");
          return;
        }

        const orderId = buildUpgradeOrderId(sellerId, billingCycle);

        setTradeWaveBusy("Asking Trade Wave to charge the fee…");
        const charge = await chargeTradeWave({
          orderId,
          amountUsd: quote.amountUsd,
          phone,
          customer: { firstName: storeName },
        });

        setTradeWaveBusy(
          `Approve ETB ${charge.amountEtb} on ${phone}. Waiting for the rail…`,
        );
        const settled = await awaitTradeWavePayment(orderId);
        setTradeWaveBusy("");

        if (!settled.paid) {
          toast.error(
            settled.status === "failed"
              ? "Trade Wave declined the fee. The plan has not changed."
              : "Trade Wave has not confirmed the fee yet. The plan has not changed.",
          );
          return;
        }
        toast.success(`Trade Wave took ETB ${settled.amount}. Reference ${settled.reference}.`);
      }

      await upgradeSellerPlanMutation.mutateAsync({
        sellerId,
        billingCycle,
        paymentMethod: payWithTradeWave
          ? ("Telebirr" as SubscriptionRecord["paymentMethod"])
          : paymentMethod,
      });
      toast.success(
        `${storeName} upgraded to Merchant Pro — unlimited listings unlocked!`,
      );
      onUpgraded?.();
      onClose();
    } catch (err) {
      setTradeWaveBusy("");
      toast.error((err as Error).message || "Could not complete Pro upgrade.");
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-upgrade-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-rabbit-red">
              <HiOutlineSparkles className="h-4 w-4" />
              {hitCapReason ? "Listing Slot Limit Reached" : "Merchant Plan"}
            </p>
            <h2
              id="seller-upgrade-modal-title"
              className="mt-1 text-2xl font-black tracking-tight text-slate-900"
            >
              {hitCapReason
                ? `Unlock Unlimited Listings for ${storeName}`
                : `Upgrade ${storeName} to Merchant Pro`}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {hitCapReason
                ? `Starter Free includes up to ${limit} live published listings at once. Your current draft stays safe.`
                : "Scale inventory across Buy Now goods, Classifieds, and Bookable Services without publishing caps."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="rounded-full border border-gray-200 p-2 text-slate-600 hover:border-black hover:text-black"
          >
            <HiXMark className="h-4 w-4" />
          </button>
        </div>

        {/* Live Quota Progress Meter */}
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-amber-950">
            <span>Starter Free Active Slot Usage</span>
            <span>
              {activeCount} / {limit} active listings
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-amber-200/70">
            <div
              className={`h-full rounded-full transition-all ${
                activeCount >= limit ? "bg-rabbit-red" : "bg-amber-600"
              }`}
              style={{ width: `${quotaRatio}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-amber-900">
            Unpublish an older listing to free a slot, save your work as a draft,
            or upgrade to Merchant Pro below.
          </p>
        </div>

        {/* Billing Cycle Segmented Control */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex rounded-xl border border-gray-200 bg-slate-100 p-1"
          >
            {(["monthly", "annual"] as const).map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  aria-pressed={active}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {cycle === "monthly"
                    ? `Monthly (${formatPrice(SELLER_PLANS.pro.monthlyPriceUsd)}/mo)`
                    : `Annual (${formatPrice(SELLER_PLANS.pro.annualPriceUsd)}/yr · Save 20%)`}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-emerald-700">
            {quote.savingsNote}
          </span>
        </div>

        {/* Tier Comparison */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Current Plan
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              {SELLER_PLANS.free.name}
            </h3>
            <p className="mt-1 text-xl font-black text-slate-900">
              {formatPrice(0)}{" "}
              <span className="text-xs font-medium text-slate-500">/ month</span>
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              {SELLER_PLANS.free.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <HiOutlineCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border-2 border-black bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <HiOutlineCheckBadge className="h-4 w-4" />
                Recommended
              </p>
              <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                Unlimited
              </span>
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              {SELLER_PLANS.pro.name}
            </h3>
            <p className="mt-1 text-xl font-black text-slate-900">
              {formatPrice(quote.amountUsd)}{" "}
              <span className="text-xs font-medium text-slate-500">
                / {billingCycle === "annual" ? "year" : "month"}
              </span>
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
              {SELLER_PLANS.pro.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <HiOutlineCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Settlement Method & CTAs */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="upgrade-payment-method"
              className="text-xs font-bold text-slate-700"
            >
              Pay with
            </label>
            <select
              id="upgrade-payment-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as SubscriptionRecord["paymentMethod"],
                )
              }
              className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              <option value="Telebirr">Telebirr</option>
              <option value="CBE Birr">CBE Birr</option>
              <option value="Card">Card</option>
            </select>
          </div>

          <label className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-left">
            <input
              type="checkbox"
              checked={payWithTradeWave}
              onChange={(event) => setPayWithTradeWave(event.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span className="text-xs text-slate-700">
              <span className="font-semibold">Take the fee through Trade Wave</span>
              <span className="block text-slate-600">
                Charges the seller's telebirr wallet directly — no redirect. The
                fee is taken before the plan changes, so a declined payment
                leaves the plan alone.
              </span>
            </span>
          </label>

          {payWithTradeWave && (
            <div className="mt-3 text-left">
              <label
                htmlFor="tradewave-phone"
                className="text-xs font-semibold text-slate-700"
              >
                Seller's telebirr number
              </label>
              <input
                id="tradewave-phone"
                inputMode="numeric"
                placeholder="0911220000"
                value={tradeWavePhone}
                onChange={(event) =>
                  setTradeWavePhone(event.target.value.replace(/\D/g, "").slice(0, 10))
                }
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 font-mono text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">
                In test mode a number ending <span className="font-mono">0000</span>{" "}
                succeeds and <span className="font-mono">1111</span> is declined.
              </p>
              {tradeWaveBusy && (
                <p className="mt-2 text-xs font-medium text-emerald-800">{tradeWaveBusy}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {onSaveAsDraftInstead && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSaveAsDraftInstead();
                }}
                className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-black"
              >
                Save as Draft Instead
              </button>
            )}
            <button
              type="button"
              disabled={upgradeSellerPlanMutation.isPending || Boolean(tradeWaveBusy)}
              onClick={() => void handleUpgrade()}
              className="rounded-xl bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {upgradeSellerPlanMutation.isPending
                ? "Upgrading..."
                : `Upgrade to Pro (${formatPrice(quote.amountUsd)})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
