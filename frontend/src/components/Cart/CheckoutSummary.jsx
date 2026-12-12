import { useState } from "react";
import { HiOutlineTag } from "react-icons/hi2";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { formatMoney } from "../../utils/currencyHelpers";

export default function CheckoutSummary({
  summary,
  country,
  overrideItems = null,
  diasporaOrder = null,
}) {
  const {
    items,
    appliedCoupon,
    couponError,
    isValidatingCoupon,
    applyCouponCode,
    removeCoupon,
    removeItem,
  } = useCart();
  const displayItems = overrideItems || items;
  const isAgreedOfferCheckout = Boolean(overrideItems);
  const { formatPrice } = useMarketplace();
  const isDiasporaUsd = Boolean(diasporaOrder?.enabled);
  const displayMoney = (amount) =>
    isDiasporaUsd ? formatMoney(amount, "USD") : formatPrice(amount);

  const [promoInput, setPromoInput] = useState("");

  const handlePromoSubmit = async (event) => {
    event.preventDefault();
    const res = await applyCouponCode(promoInput);
    if (res.ok) {
      setPromoInput("");
      toast.success(`Promo code ${res.coupon.code} applied!`);
    }
  };

  const taxPercent = Math.round((summary.taxRate || 0) * 100);

  return (
    <aside className="h-fit rounded-2xl border border-gray-100 bg-gray-50 p-6 lg:sticky lg:top-24">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-gray-900">Order Summary</h3>
        {summary.vendorCount > 1 && (
          <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Split across {summary.vendorCount} sellers
          </span>
        )}
      </div>

      {isDiasporaUsd && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-950">
          <p className="font-bold uppercase tracking-wide text-indigo-900">
            Diaspora USD Settlement
          </p>
          <p className="mt-0.5">
            Delivering to{" "}
            <strong className="font-semibold">
              {diasporaOrder.recipientName || "Family in Ethiopia"}
            </strong>
            {diasporaOrder.recipientCity
              ? ` (${diasporaOrder.recipientSubCity ? `${diasporaOrder.recipientSubCity}, ` : ""}${diasporaOrder.recipientCity}, Ethiopia)`
              : ""}
          </p>
        </div>
      )}

      <div className="mt-4 divide-y divide-gray-200 border-t border-gray-200">
        {displayItems.map((product) => (
          <div
            key={product.sku}
            className={`flex items-start justify-between gap-3 py-4 ${
              product.isUnavailable ? "rounded-lg bg-red-50/70 px-2" : ""
            }`}
          >
            <div className="flex items-start gap-3">
              <img
                loading="lazy"
                decoding="async"
                src={product.image}
                alt={product.name}
                className={`h-20 w-16 shrink-0 rounded-lg object-cover ${
                  product.isUnavailable ? "opacity-50 grayscale" : ""
                }`}
              />
              <div>
                <h4 className="text-sm font-semibold text-gray-900">
                  {product.name}
                </h4>
                {product.sellerName && (
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                    Sold by {product.sellerName}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-gray-500">
                  {product.itemType === "service_booking" && product.serviceBooking
                    ? `Booking: ${product.serviceBooking.slot} · ${product.serviceBooking.serviceArea}`
                    : `${product.color} · Size ${product.size}`}
                </p>
                {product.isUnavailable ? (
                  <div className="mt-1 space-y-1">
                    <p className="text-xs font-semibold text-red-600">
                      {product.unavailableReason || "Unavailable"}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(product.sku)}
                      className="text-xs font-semibold text-red-700 underline hover:text-red-900"
                    >
                      Remove item
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-gray-600">
                    {displayMoney(product.price)} × {product.quantity}
                  </p>
                )}
              </div>
            </div>

            {!product.isUnavailable && (
              <p className="text-sm font-bold text-gray-900">
                {displayMoney(product.price * product.quantity)}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Multi-Vendor Shipment & Commission Breakdown */}
      {summary.subOrders?.length > 1 && (
        <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-slate-500">
            Per-Seller Fulfillment Split
          </p>
          {summary.subOrders.map((sub, idx) => (
            <div
              key={sub.sellerId}
              className="flex items-center justify-between border-t border-slate-100 pt-2 first:border-t-0 first:pt-0"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  Shipment {idx + 1}: {sub.sellerName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {sub.items.length}{" "}
                  {sub.items.length === 1 ? "line item" : "line items"} ·{" "}
                  Shipping:{" "}
                  {sub.shippingCost === 0
                    ? "Free"
                    : displayMoney(sub.shippingCost)}
                </p>
              </div>
              <span className="font-bold text-slate-900">
                {displayMoney(sub.total)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Promo Code (hidden for pre-negotiated offer deals) */}
      {!isAgreedOfferCheckout && (
        <div className="my-4 border-y border-gray-200 py-4">
        {appliedCoupon ? (
          <div
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
              summary.couponEligible
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <HiOutlineTag
                className={`h-4 w-4 ${
                  summary.couponEligible ? "text-emerald-600" : "text-amber-600"
                }`}
              />
              {summary.couponEligible
                ? `Code ${appliedCoupon.code} applied`
                : `Code ${appliedCoupon.code} requires $${Number(appliedCoupon.minSubtotal || 0).toFixed(2)} minimum`}
            </span>
            <button
              type="button"
              onClick={removeCoupon}
              className="font-semibold underline"
            >
              Remove
            </button>
          </div>
        ) : (
          <form onSubmit={handlePromoSubmit} className="flex gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={(event) => setPromoInput(event.target.value)}
              placeholder="Promo code (e.g. WELCOME10)"
              aria-label="Checkout promo code"
              className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs uppercase placeholder:normal-case focus:border-black focus:outline-none"
            />
            <button
              type="submit"
              disabled={isValidatingCoupon || summary.itemCount === 0}
              className="rounded-lg border border-black bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-black hover:text-white disabled:opacity-50"
            >
              {isValidatingCoupon ? "..." : "Apply"}
            </button>
          </form>
        )}
        {couponError && (
          <p className="mt-1.5 text-xs font-medium text-red-600">
            {couponError}
          </p>
        )}
        </div>
      )}

      {/* Pricing Breakdown */}
      <div className="space-y-2 text-sm text-gray-700">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-medium">{displayMoney(summary.subtotal)}</span>
        </div>

        {summary.discountAmount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discount ({appliedCoupon?.code})</span>
            <span>-{displayMoney(summary.discountAmount)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span>
            {summary.shippingMethod}
            {summary.vendorCount > 1 ? ` (${summary.vendorCount} sellers)` : ""}
          </span>
          <span className="font-medium">
            {summary.shippingCost === 0
              ? "Free"
              : displayMoney(summary.shippingCost)}
          </span>
        </div>

        <div className="flex justify-between">
          <span>
            Estimated Tax ({taxPercent}%{country ? ` · ${country}` : ""})
          </span>
          <span className="font-medium">{displayMoney(summary.tax)}</span>
        </div>

        {summary.totalPlatformCommission > 0 && (
          <div className="flex justify-between text-xs text-slate-500">
            <span>Platform Escrow & Seller Protection Fee (included)</span>
            <span>{displayMoney(summary.totalPlatformCommission)}</span>
          </div>
        )}

        <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-bold text-gray-900">
          <span>Total {isDiasporaUsd ? "(USD)" : ""}</span>
          <span>{displayMoney(summary.total)}</span>
        </div>

        {isDiasporaUsd && (
          <p className="text-right text-[11px] text-gray-500">
            Reference value in ETB: {formatMoney(summary.total, "ETB")} (charged in USD)
          </p>
        )}
      </div>
    </aside>
  );
}
