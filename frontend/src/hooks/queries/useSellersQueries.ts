import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as sellersApi from "../../api/sellersApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";
import type { SellerVerificationStatus } from "../../types/seller.ts";

export function useSellersQuery(status?: SellerVerificationStatus) {
  return useQuery({
    queryKey: ["sellers", status || "all"] as const,
    queryFn: ({ signal }) => sellersApi.getSellers(status, { signal }),
  });
}

export function useMySellerProfileQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ["sellers", "user", userId || ""] as const,
    queryFn: ({ signal }) =>
      sellersApi.getSellerByUserId(userId || "", { signal }),
    enabled: Boolean(userId),
  });
}

export function usePublicStorefrontQuery(slug: string | undefined) {
  return useQuery({
    queryKey: ["sellers", "storefront", slug || ""] as const,
    queryFn: ({ signal }) =>
      sellersApi.getPublicStorefront(slug || "", { signal }),
    enabled: Boolean(slug),
  });
}

export function useSellerDashboardQuery(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: ["sellers", "dashboard", idOrSlug || ""] as const,
    queryFn: ({ signal }) =>
      sellersApi.getSellerDashboard(idOrSlug || "", { signal }),
    enabled: Boolean(idOrSlug),
  });
}

export function useSellerMutations() {
  const queryClient = useQueryClient();

  const invalidateSellerQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ["sellers"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
  };

  const applyMutation = useMutation({
    mutationFn: (payload: Parameters<typeof sellersApi.applyAsSeller>[0]) =>
      sellersApi.applyAsSeller(payload),
    onSuccess: invalidateSellerQueries,
  });

  const verificationMutation = useMutation({
    mutationFn: ({
      sellerId,
      status,
      reason,
    }: {
      sellerId: string;
      status: SellerVerificationStatus;
      reason?: string;
    }) => sellersApi.updateSellerVerification(sellerId, status, reason),
    onSuccess: invalidateSellerQueries,
  });

  const subOrderStatusMutation = useMutation({
    mutationFn: ({
      orderId,
      subOrderId,
      status,
    }: {
      orderId: string;
      subOrderId: string;
      status: string;
    }) => sellersApi.updateSubOrderStatus(orderId, subOrderId, status),
    onSuccess: invalidateSellerQueries,
  });

  return {
    applyMutation,
    verificationMutation,
    subOrderStatusMutation,
  };
}
