import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import * as listingsApi from "../../api/listingsApi.ts";
import type { ListingQueryParams } from "../../api/listingsApi.ts";
import * as reviewsApi from "../../api/reviewsApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useListingsQuery(
  params: ListingQueryParams = {},
  { enabled = true, placeholderPrevious = false } = {},
) {
  return useQuery({
    queryKey: queryKeys.listings.list(params),
    queryFn: ({ signal }) => listingsApi.getListings(params, { signal }),
    enabled,
    placeholderData: placeholderPrevious ? keepPreviousData : undefined,
  });
}

export function useCatalogSnapshotQuery() {
  return useListingsQuery({ includeDrafts: true, limit: 200 });
}

export function useListingByIdQuery(
  idOrSlug: string | undefined,
  { includeDrafts = false, enabled = true } = {},
) {
  return useQuery({
    queryKey: queryKeys.listings.detail(idOrSlug || "", includeDrafts),
    queryFn: ({ signal }) =>
      listingsApi.getListingById(idOrSlug || "", { includeDrafts, signal }),
    enabled: Boolean(idOrSlug) && enabled,
  });
}

export function useRelatedListingsQuery(
  listingId: string | undefined,
  limit = 4,
) {
  return useQuery({
    queryKey: queryKeys.listings.related(listingId || "", limit),
    queryFn: ({ signal }) =>
      listingsApi.getRelatedListings(listingId || "", limit, { signal }),
    enabled: Boolean(listingId),
  });
}

export function useInventoryLogsQuery() {
  return useQuery({
    queryKey: queryKeys.listings.inventoryLogs,
    queryFn: ({ signal }) => listingsApi.getInventoryLogs({ signal }),
  });
}

export function useListingReviewsQuery(listingId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.listings.reviews(listingId || ""),
    queryFn: ({ signal }) =>
      reviewsApi.getReviewsByListingId(listingId || "", { signal }),
    enabled: Boolean(listingId),
  });
}

export function useRestockAlertQuery(sku: string | undefined) {
  return useQuery({
    queryKey: queryKeys.listings.restockAlert(sku || ""),
    queryFn: ({ signal }) =>
      listingsApi.getRestockAlert(sku || "", { signal }),
    enabled: Boolean(sku),
  });
}

export function useListingMutations() {
  const queryClient = useQueryClient();

  const invalidateListings = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.listings.inventoryLogs,
    });
  };

  const createListingMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      listingsApi.createListing(payload),
    onSuccess: invalidateListings,
  });

  const updateListingMutation = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Record<string, unknown>;
    }) => listingsApi.updateListing(id, updates),
    onSuccess: invalidateListings,
  });

  const deleteListingMutation = useMutation({
    mutationFn: (id: string) => listingsApi.deleteListing(id),
    onSuccess: invalidateListings,
  });

  const adjustStockMutation = useMutation({
    mutationFn: ({
      id,
      sku,
      delta,
      reason,
    }: {
      id: string;
      sku: string;
      delta: number;
      reason?: string;
    }) => listingsApi.adjustVariantStock(id, sku, delta, reason),
    onSuccess: invalidateListings,
  });

  return {
    createListingMutation,
    updateListingMutation,
    deleteListingMutation,
    adjustStockMutation,
  };
}
