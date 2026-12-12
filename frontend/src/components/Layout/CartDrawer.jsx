import { useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineExclamationTriangle,
  HiOutlineShoppingBag,
  HiOutlineTag,
} from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useModalBehavior } from "../../hooks/useModalBehavior";
import CartContents from "../Cart/CartContents";

export default function CartDrawer() {
  const navigate = useNavigate();
  const { formatPrice } = useMarketplace();
  const {
    items,
    itemCount,
    unavailableCount,
    hasUnavailableItems,
    subtotal,
    discountAmount,
    shippingCost,
    total,
    couponEligible,
    isFreeShipping,
    amountToFreeShipping,
    freeShippingProgress,
    appliedCoupon,
    couponError,
    isValidatingCoupon,
    isDrawerOpen,
    closeDrawer,
    applyCouponCode,
    removeCoupon,
  } = useCart();

  const [promoInput, setPromoInput] = useState("");

  const dialogRef = useModalBehavior({
    isOpen: isDrawerOpen,
    onClose: closeDrawer,
  });

  const handleCheckout = () => {
    if (itemCount === 0 || hasUnavailableItems) return;
    closeDrawer();
    navigate("/checkout");
  };

  const handleBrowseShop = () => {
    closeDrawer();
    navigate("/collections/all");
  };

  const handlePromoSubmit = async (event) => {
    event.preventDefault();
    const res = await applyCouponCode(promoInput);
    if (res.ok) {
      setPromoInput("");
      toast.success(`Promo code ${res.coupon.code} applied!`);
    }
  };

  const drawerLayer = (
    <>
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        aria-hidden="true"
        className={`fixed inset-0 z-[60] bg-black/40 backdrop-blur-xs transition-opacity duration-300 ${
          isDrawerOpen
            ? "visible opacity-100"
            : "pointer-events-none invisible opacity-0"
        }`}
      />

      {/* Drawer */}
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={isDrawerOpen}
        aria-hidden={!isDrawerOpen}
        aria-label="Shopping cart"
        className={`fixed inset-y-0 right-0 z-[70] flex w-full max-w-md transform flex-col bg-white shadow-2xl transition-all duration-300 focus:outline-none ${
          isDrawerOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 p-4 sm:px-6">
          <h2 className="text-lg font-bold text-gray-900">
            Your Cart{" "}
            <span className="text-sm font-normal text-gray-500">
              ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
          </h2>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close shopping cart"
            className="rounded-full p-2 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
          >
            <IoMdClose className="h-6 w-6" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {itemCount > 0 && (
          <div className="border-b border-gray-100 bg-gray-50 px-4 py-3 sm:px-6">
            <p className="text-xs font-medium text-gray-700">
              {isFreeShipping ? (
                <span className="font-semibold text-emerald-700">
                  You&apos;ve unlocked FREE standard shipping!
                </span>
              ) : (
                <>
                  Add{" "}
                  <span className="font-bold text-gray-900">
                    ${amountToFreeShipping.toFixed(2)}
                  </span>{" "}
                  more for FREE standard shipping
                </>
              )}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isFreeShipping ? "bg-emerald-600" : "bg-black"
                }`}
                style={{ width: `${freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Unavailable Items Warning */}
        {hasUnavailableItems && (
          <div className="flex items-start gap-2.5 border-b border-red-100 bg-red-50 px-4 py-3 text-xs text-red-800 sm:px-6">
            <HiOutlineExclamationTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>
              {unavailableCount}{" "}
              {unavailableCount === 1 ? "item is" : "items are"} sold out or
              unavailable. Remove unavailable items before checking out.
            </span>
          </div>
        )}

        {/* Body */}
        <div className="grow overflow-y-auto p-4 sm:px-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 rounded-full bg-gray-100 p-5 text-gray-400">
                <HiOutlineShoppingBag className="h-10 w-10" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                Your cart is empty
              </h3>
              <p className="mt-1 max-w-xs text-sm text-gray-500">
                Discover our latest arrivals and essentials to start building
                your bag.
              </p>
              <button
                type="button"
                onClick={handleBrowseShop}
                className="mt-6 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            <CartContents />
          )}
        </div>

        {/* Footer: Promo & Totals */}
        {items.length > 0 && (
          <div className="sticky bottom-0 border-t border-gray-200 bg-white p-4 sm:px-6">
            {/* Promo Code */}
            <div className="mb-4">
              {appliedCoupon ? (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                    couponEligible
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <HiOutlineTag
                      className={`h-4 w-4 ${
                        couponEligible ? "text-emerald-600" : "text-amber-600"
                      }`}
                    />
                    {couponEligible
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
                    aria-label="Promo code"
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-xs uppercase placeholder:normal-case focus:border-black focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isValidatingCoupon || itemCount === 0}
                    className="rounded-lg border border-black px-4 py-2 text-xs font-semibold text-black transition hover:bg-black hover:text-white disabled:opacity-50"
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

            {/* Totals Breakdown */}
            <div className="mb-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between text-gray-600">
                <span>Estimated Shipping</span>
                <span>
                  {shippingCost === 0 ? "Free" : formatPrice(shippingCost)}
                </span>
              </div>

              <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold text-gray-900">
                <span>Estimated Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={hasUnavailableItems || itemCount === 0}
              className="w-full rounded-lg bg-black py-3 font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {hasUnavailableItems
                ? "Remove unavailable items to checkout"
                : "Checkout"}
            </button>
            <p className="mt-2 text-center text-xs tracking-tight text-gray-500">
              Taxes calculated at checkout.
            </p>
          </div>
        )}
      </aside>
    </>
  );

  if (typeof document === "undefined") return drawerLayer;
  return createPortal(drawerLayer, document.body);
}
