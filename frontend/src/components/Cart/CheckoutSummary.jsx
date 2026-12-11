import { useState } from "react";
import { HiOutlineTag } from "react-icons/hi2";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";

export default function CheckoutSummary({ summary, country }) {
  const {
    items,
    appliedCoupon,
    couponError,
    isValidatingCoupon,
    applyCouponCode,
    removeCoupon,
    removeItem,
  } = useCart();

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
      <h3 className="text-lg font-bold text-gray-900">Order Summary</h3>

      <div className="mt-4 divide-y divide-gray-200 border-t border-gray-200">
        {items.map((product) => (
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
                <p className="mt-0.5 text-xs text-gray-500">
                  {product.color} · Size {product.size}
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
                    ${product.price.toFixed(2)} × {product.quantity}
                  </p>
                )}
              </div>
            </div>

            {!product.isUnavailable && (
              <p className="text-sm font-bold text-gray-900">
                ${(product.price * product.quantity).toFixed(2)}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Promo Code */}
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

      {/* Pricing Breakdown */}
      <div className="space-y-2 text-sm text-gray-700">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-medium">${summary.subtotal.toFixed(2)}</span>
        </div>

        {summary.discountAmount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discount ({appliedCoupon?.code})</span>
            <span>-${summary.discountAmount.toFixed(2)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span>{summary.shippingMethod}</span>
          <span className="font-medium">
            {summary.shippingCost === 0
              ? "Free"
              : `$${summary.shippingCost.toFixed(2)}`}
          </span>
        </div>

        <div className="flex justify-between">
          <span>
            Estimated Tax ({taxPercent}%{country ? ` · ${country}` : ""})
          </span>
          <span className="font-medium">${summary.tax.toFixed(2)}</span>
        </div>

        <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-bold text-gray-900">
          <span>Total</span>
          <span>${summary.total.toFixed(2)}</span>
        </div>
      </div>
    </aside>
  );
}
