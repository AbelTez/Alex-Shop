import { useCallback, useEffect, useMemo, useState } from "react";
import * as couponsApi from "../api/couponsApi";
import {
  CART_STORAGE_KEY,
  computeCartTotals,
  hydrateCartItems,
  mergeBundledServiceItem,
  mergeCartItem,
} from "../utils/cartHelpers";
import { analytics } from "../utils/analytics";
import { CartContext } from "./cartContext";
import { useProducts } from "./productContext";

function readCartStorage() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { items: [], appliedCoupon: null };
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed?.items) ? parsed.items : [],
      appliedCoupon: parsed?.appliedCoupon || null,
    };
  } catch {
    return { items: [], appliedCoupon: null };
  }
}

function writeCartStorage(state) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

/**
 * Manages client-owned cart persistence in localStorage, drawer open state,
 * live variant hydration, coupon validation, and reliable aria-live announcements.
 */
export function CartProvider({ children }) {
  const { publishedProducts, isLoading: isProductsLoading } = useProducts();
  const [cartState, setCartState] = useState(readCartStorage);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [announcementState, setAnnouncementState] = useState({
    text: "",
    seq: 0,
  });

  const announce = useCallback((text) => {
    setAnnouncementState((prev) => ({ text, seq: prev.seq + 1 }));
  }, []);

  useEffect(() => {
    writeCartStorage(cartState);
  }, [cartState]);

  useEffect(() => {
    const handleStorageSync = (event) => {
      if (event.key === CART_STORAGE_KEY) {
        setCartState(readCartStorage());
      }
    };
    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, []);

  const isCatalogLoaded = !isProductsLoading;

  const items = useMemo(
    () =>
      hydrateCartItems(cartState.items, publishedProducts, isCatalogLoaded),
    [cartState.items, publishedProducts, isCatalogLoaded],
  );

  const totals = useMemo(
    () => computeCartTotals(items, cartState.appliedCoupon),
    [items, cartState.appliedCoupon],
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const toggleDrawer = useCallback(() => setIsDrawerOpen((prev) => !prev), []);

  const addItem = useCallback(
    (product, variant, quantity = 1) => {
      const preview = mergeCartItem(items, product, variant, quantity);
      if (preview.addedQuantity === 0) {
        return { ok: false, addedQuantity: 0, clamped: preview.clamped };
      }

      setCartState((prev) => {
        const syncedPrev = hydrateCartItems(
          prev.items,
          publishedProducts,
          isCatalogLoaded,
        );
        const merged = mergeCartItem(syncedPrev, product, variant, quantity);
        if (merged.addedQuantity === 0) return prev;
        return { ...prev, items: merged.items };
      });

      analytics.addToCart(product, variant, preview.addedQuantity);
      announce(
        `Added ${preview.addedQuantity} ${product.name} (${variant.color}, ${variant.size}) to your cart.`,
      );

      return {
        ok: true,
        addedQuantity: preview.addedQuantity,
        clamped: preview.clamped,
      };
    },
    [items, publishedProducts, isCatalogLoaded, announce],
  );

  const addBundledServiceItem = useCallback(
    (serviceCartItem) => {
      if (!serviceCartItem?.serviceBooking) {
        return { ok: false };
      }

      setCartState((prev) => {
        const syncedPrev = hydrateCartItems(
          prev.items,
          publishedProducts,
          isCatalogLoaded,
        );
        const merged = mergeBundledServiceItem(syncedPrev, serviceCartItem);
        return { ...prev, items: merged.items };
      });

      announce(
        `Added bundled service booking ${serviceCartItem.name} (${serviceCartItem.serviceBooking.slot} · ${serviceCartItem.serviceBooking.serviceArea}) to your cart.`,
      );
      return { ok: true };
    },
    [publishedProducts, isCatalogLoaded, announce],
  );

  const updateQuantity = useCallback(
    (sku, nextQuantity) => {
      const liveTarget = items.find((item) => item.sku === sku);
      if (!liveTarget || liveTarget.isUnavailable) return;

      const maxStock = Math.max(1, Number(liveTarget.maxStock) || 1);
      const clampedQty = Math.max(1, Math.min(nextQuantity, maxStock));

      setCartState((prev) => {
        const idx = prev.items.findIndex((item) => item.sku === sku);
        if (idx === -1) return prev;

        if (nextQuantity <= 0) {
          return {
            ...prev,
            items: prev.items.filter((item) => item.sku !== sku),
          };
        }

        const nextItems = [...prev.items];
        nextItems[idx] = {
          ...prev.items[idx],
          maxStock,
          quantity: clampedQty,
        };
        return { ...prev, items: nextItems };
      });

      announce(
        nextQuantity <= 0
          ? `Removed ${liveTarget.name} from your cart.`
          : `Updated ${liveTarget.name} quantity to ${clampedQty}.`,
      );
    },
    [items, announce],
  );

  const removeItem = useCallback(
    (sku) => {
      const target = items.find((item) => item.sku === sku);
      if (!target) return;

      setCartState((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.sku !== sku),
      }));

      analytics.removeFromCart(target);
      announce(`Removed ${target.name} from your cart.`);
    },
    [items, announce],
  );

  const clearCart = useCallback(() => {
    setCartState({ items: [], appliedCoupon: null });
    setCouponError("");
    announce("Your cart has been cleared.");
  }, [announce]);

  const applyCouponCode = useCallback(
    async (code) => {
      const trimmed = String(code || "").trim();
      if (!trimmed) {
        setCouponError("Please enter a promo code.");
        return { ok: false, error: "Please enter a promo code." };
      }

      setIsValidatingCoupon(true);
      setCouponError("");
      try {
        const result = await couponsApi.validateCoupon(trimmed, totals.subtotal);
        setCartState((prev) => ({ ...prev, appliedCoupon: result.coupon }));
        announce(`Applied promo code ${result.coupon.code}.`);
        return { ok: true, coupon: result.coupon };
      } catch (err) {
        const message = err?.message || "Invalid promo code.";
        setCouponError(message);
        return { ok: false, error: message };
      } finally {
        setIsValidatingCoupon(false);
      }
    },
    [totals.subtotal, announce],
  );

  const removeCoupon = useCallback(() => {
    setCartState((prev) => ({ ...prev, appliedCoupon: null }));
    setCouponError("");
    announce("Promo code removed.");
  }, [announce]);

  // Report cart views when the drawer opens, not on every total change.
  useEffect(() => {
    if (isDrawerOpen) {
      analytics.viewCart(items, totals.total);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDrawerOpen]);

  // Zero-width space on alternating calls mutates DOM text so identical consecutive actions re-announce
  const liveAnnouncement =
    announcementState.text && announcementState.seq % 2 === 1
      ? `${announcementState.text}\u200B`
      : announcementState.text;

  const value = useMemo(
    () => ({
      items,
      appliedCoupon: cartState.appliedCoupon,
      couponError,
      isValidatingCoupon,
      isDrawerOpen,
      ...totals,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addItem,
      addBundledServiceItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyCouponCode,
      removeCoupon,
    }),
    [
      items,
      cartState.appliedCoupon,
      couponError,
      isValidatingCoupon,
      isDrawerOpen,
      totals,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addItem,
      addBundledServiceItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyCouponCode,
      removeCoupon,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveAnnouncement}
      </div>
    </CartContext.Provider>
  );
}
