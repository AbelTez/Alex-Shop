import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, type ReactNode } from "react";
import {
  useCatalogSnapshotQuery,
  useListingMutations,
} from "../hooks/queries/useListingsQueries.ts";
import { queryKeys } from "../lib/queryClient.ts";
import type { Listing } from "../types/listing.ts";
import { ProductContext } from "./productContext.ts";

/**
 * Provides the marketplace listing catalog backed by TanStack Query + MSW,
 * exposing both `listings` and transitional `products` names so existing screens stay intact.
 */
export function ProductProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const catalogQuery = useCatalogSnapshotQuery();
  const {
    createListingMutation,
    updateListingMutation,
    deleteListingMutation,
    adjustStockMutation,
  } = useListingMutations();

  const listings = useMemo<Listing[]>(
    () => catalogQuery.data?.items || [],
    [catalogQuery.data],
  );

  const publishedListings = useMemo<Listing[]>(
    () => listings.filter((listing) => listing.status === "published"),
    [listings],
  );

  const refreshProducts = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
  }, [queryClient]);

  const getListingById = useCallback(
    (
      idOrSlug: string,
      { includeDrafts = false }: { includeDrafts?: boolean } = {},
    ): Listing | null => {
      const source = includeDrafts ? listings : publishedListings;
      return (
        source.find(
          (item) => item._id === idOrSlug || item.slug === idOrSlug,
        ) || null
      );
    },
    [listings, publishedListings],
  );

  const createListing = useCallback(
    (payload: Record<string, unknown>) =>
      createListingMutation.mutateAsync(payload),
    [createListingMutation],
  );

  const updateListing = useCallback(
    (id: string, updates: Record<string, unknown>) =>
      updateListingMutation.mutateAsync({ id, updates }),
    [updateListingMutation],
  );

  const deleteListing = useCallback(
    (id: string) => deleteListingMutation.mutateAsync(id),
    [deleteListingMutation],
  );

  const adjustVariantStock = useCallback(
    (id: string, sku: string, delta: number, reason?: string) =>
      adjustStockMutation.mutateAsync({ id, sku, delta, reason }),
    [adjustStockMutation],
  );

  const error = catalogQuery.error
    ? (catalogQuery.error as Error).message || "Failed to load listings"
    : null;

  const value = useMemo(
    () => ({
      listings,
      publishedListings,
      products: listings,
      publishedProducts: publishedListings,
      isLoading: catalogQuery.isPending,
      error,
      refreshListings: refreshProducts,
      refreshProducts,
      getListingById,
      getProductById: getListingById,
      createListing,
      createProduct: createListing,
      updateListing,
      updateProduct: updateListing,
      deleteListing,
      deleteProduct: deleteListing,
      adjustVariantStock,
    }),
    [
      listings,
      publishedListings,
      catalogQuery.isPending,
      error,
      refreshProducts,
      getListingById,
      createListing,
      updateListing,
      deleteListing,
      adjustVariantStock,
    ],
  );

  return (
    <ProductContext.Provider value={value}>{children}</ProductContext.Provider>
  );
}
