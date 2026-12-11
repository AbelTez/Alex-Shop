import { useCallback, useEffect, useMemo, useState } from "react";
import {
  WISHLIST_STORAGE_KEY,
  hydrateWishlistEntries,
  toggleWishlistEntry,
} from "../utils/wishlistHelpers";
import { analytics } from "../utils/analytics";
import { useProducts } from "./productContext";
import { WishlistContext } from "./wishlistContext";

function readWishlistStorage() {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeWishlistStorage(entries) {
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

/**
 * Manages client-owned wishlist entries persisted in localStorage, hydrated against
 * the live published product catalog with cross-tab sync and aria-live announcements.
 */
export function WishlistProvider({ children }) {
  const { publishedProducts, isLoading: isProductsLoading } = useProducts();
  const [entries, setEntries] = useState(readWishlistStorage);
  const [announcementState, setAnnouncementState] = useState({
    text: "",
    seq: 0,
  });

  const announce = useCallback((text) => {
    setAnnouncementState((prev) => ({ text, seq: prev.seq + 1 }));
  }, []);

  useEffect(() => {
    writeWishlistStorage(entries);
  }, [entries]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === WISHLIST_STORAGE_KEY) {
        setEntries(readWishlistStorage());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const items = useMemo(
    () =>
      hydrateWishlistEntries(entries, publishedProducts, !isProductsLoading),
    [entries, publishedProducts, isProductsLoading],
  );

  const isInWishlist = useCallback(
    (productId) => entries.some((entry) => entry.productId === productId),
    [entries],
  );

  const toggleWishlist = useCallback(
    (product, prefs = {}) => {
      const productId = typeof product === "string" ? product : product?._id;
      const productName =
        typeof product === "string" ? "Item" : product?.name || "Item";
      if (!productId) return { added: false };

      const preview = toggleWishlistEntry(entries, productId, prefs);

      setEntries((prev) => toggleWishlistEntry(prev, productId, prefs).entries);
      if (preview.added && typeof product === "object") {
        analytics.addToWishlist(product);
      }
      announce(
        preview.added
          ? `Added ${productName} to your wishlist.`
          : `Removed ${productName} from your wishlist.`,
      );

      return { added: preview.added };
    },
    [entries, announce],
  );

  const removeFromWishlist = useCallback(
    (productId, productName = "Item") => {
      setEntries((prev) =>
        prev.filter((entry) => entry.productId !== productId),
      );
      announce(`Removed ${productName} from your wishlist.`);
    },
    [announce],
  );

  const clearWishlist = useCallback(() => {
    setEntries([]);
    announce("Cleared your wishlist.");
  }, [announce]);

  const liveAnnouncement =
    announcementState.text && announcementState.seq % 2 === 1
      ? `${announcementState.text}\u200B`
      : announcementState.text;

  const value = useMemo(
    () => ({
      entries,
      items,
      wishlistCount: entries.length,
      isLoading: isProductsLoading,
      isInWishlist,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
    }),
    [
      entries,
      items,
      isProductsLoading,
      isInWishlist,
      toggleWishlist,
      removeFromWishlist,
      clearWishlist,
    ],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveAnnouncement}
      </div>
    </WishlistContext.Provider>
  );
}
