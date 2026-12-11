import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  API_STORAGE_KEYS,
  STORAGE_SYNC_EVENT,
} from "../api/mockClient";
import * as productsApi from "../api/productsApi";
import { ProductContext } from "./productContext";

function fetchCatalogSnapshot(options = {}) {
  return productsApi.getProducts(
    { includeDrafts: true, limit: 200 },
    options,
  );
}

/**
 * Provides the variant-first product catalog fetched asynchronously via productsApi,
 * keeping storefront and admin views synchronized across modules and browser tabs.
 */
export function ProductProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  const applySuccess = useCallback((result) => {
    if (!isMountedRef.current) return;
    setProducts(result.items);
    setError(null);
    setIsLoading(false);
  }, []);

  const applyError = useCallback((err) => {
    if (err?.name === "AbortError" || !isMountedRef.current) return;
    setError(err?.message || "Failed to load products");
    setIsLoading(false);
  }, []);

  const refreshProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchCatalogSnapshot({ delayMs: 200 });
      applySuccess(result);
    } catch (err) {
      applyError(err);
    }
  }, [applySuccess, applyError]);

  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();

    fetchCatalogSnapshot({ delayMs: 200, signal: controller.signal })
      .then(applySuccess)
      .catch(applyError);

    const handleSync = () => {
      fetchCatalogSnapshot({ delayMs: 0 })
        .then(applySuccess)
        .catch(applyError);
    };

    const handleCrossTabSync = (event) => {
      if (event.key === API_STORAGE_KEYS.PRODUCTS) {
        handleSync();
      }
    };

    const handleInTabSync = (event) => {
      if (event.detail?.key === API_STORAGE_KEYS.PRODUCTS) {
        handleSync();
      }
    };

    window.addEventListener("storage", handleCrossTabSync);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTabSync);

    return () => {
      isMountedRef.current = false;
      controller.abort();
      window.removeEventListener("storage", handleCrossTabSync);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTabSync);
    };
  }, [applySuccess, applyError]);

  const publishedProducts = useMemo(
    () => products.filter((product) => product.status === "published"),
    [products],
  );

  /**
   * Resolves a product by `_id` or `slug`.
   * Searches published products only unless `includeDrafts: true` is requested by admin views.
   */
  const getProductById = useCallback(
    (idOrSlug, { includeDrafts = false } = {}) => {
      const source = includeDrafts ? products : publishedProducts;
      return (
        source.find(
          (item) => item._id === idOrSlug || item.slug === idOrSlug,
        ) || null
      );
    },
    [products, publishedProducts],
  );

  const createProduct = useCallback(async (payload) => {
    return productsApi.createProduct(payload);
  }, []);

  const updateProduct = useCallback(async (productId, updates) => {
    return productsApi.updateProduct(productId, updates);
  }, []);

  const deleteProduct = useCallback(async (productId) => {
    return productsApi.deleteProduct(productId);
  }, []);

  const adjustVariantStock = useCallback(
    async (productId, sku, delta, reason) => {
      return productsApi.adjustVariantStock(productId, sku, delta, reason);
    },
    [],
  );

  const value = useMemo(
    () => ({
      products,
      publishedProducts,
      isLoading,
      error,
      refreshProducts,
      getProductById,
      createProduct,
      updateProduct,
      deleteProduct,
      adjustVariantStock,
    }),
    [
      products,
      publishedProducts,
      isLoading,
      error,
      refreshProducts,
      getProductById,
      createProduct,
      updateProduct,
      deleteProduct,
      adjustVariantStock,
    ],
  );

  return (
    <ProductContext.Provider value={value}>{children}</ProductContext.Provider>
  );
}
