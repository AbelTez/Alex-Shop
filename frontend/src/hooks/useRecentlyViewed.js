import { useEffect, useMemo, useState } from "react";
import { useProducts } from "../context/productContext";
import {
  RECENTLY_VIEWED_EVENT,
  RECENTLY_VIEWED_STORAGE_KEY,
  readRecentlyViewedIds,
} from "../utils/recentlyViewedHelpers";

/**
 * Returns recently viewed published products in most-recent-first order,
 * excluding an optional productId (e.g., the product currently shown on the PDP).
 */
export function useRecentlyViewed(excludeProductId = "", limit = 4) {
  const { publishedProducts, isLoading } = useProducts();
  const [recentIds, setRecentIds] = useState(readRecentlyViewedIds);

  useEffect(() => {
    const syncFromStorage = () => {
      setRecentIds(readRecentlyViewedIds());
    };

    const handleStorage = (event) => {
      if (event.key === RECENTLY_VIEWED_STORAGE_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(RECENTLY_VIEWED_EVENT, syncFromStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(RECENTLY_VIEWED_EVENT, syncFromStorage);
    };
  }, []);

  const recentProducts = useMemo(() => {
    if (isLoading || publishedProducts.length === 0) return [];

    return recentIds
      .filter((id) => id !== excludeProductId)
      .map((id) => publishedProducts.find((product) => product._id === id))
      .filter(Boolean)
      .slice(0, limit);
  }, [recentIds, excludeProductId, limit, publishedProducts, isLoading]);

  return { recentProducts, isLoading };
}
