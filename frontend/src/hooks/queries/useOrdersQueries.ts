import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ordersApi from "../../api/ordersApi.ts";
import type { OrderFilterParams } from "../../api/ordersApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useOrdersQuery(filters: OrderFilterParams = {}) {
  return useQuery({
    queryKey: queryKeys.orders.list(filters),
    queryFn: ({ signal }) => ordersApi.getOrders(filters, { signal }),
  });
}

export function useOrderByIdQuery(orderId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.orders.detail(orderId || ""),
    queryFn: ({ signal }) => ordersApi.getOrderById(orderId || "", { signal }),
    enabled: Boolean(orderId),
  });
}

export function usePurchaseCheckQuery(
  email: string | undefined,
  listingId: string | undefined,
) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  return useQuery({
    queryKey: queryKeys.orders.purchaseCheck(normalizedEmail, listingId || ""),
    queryFn: ({ signal }) =>
      ordersApi.hasPurchasedProduct(normalizedEmail, listingId || "", {
        signal,
      }),
    enabled: Boolean(normalizedEmail && listingId),
  });
}

export function useOrderMutations() {
  const queryClient = useQueryClient();

  const invalidateOrdersAndListings = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.listings.inventoryLogs,
    });
  };

  const placeOrderMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      ordersApi.createOrder(payload),
    onSuccess: invalidateOrdersAndListings,
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: string }) =>
      ordersApi.updateOrderStatus(orderId, status),
    onSuccess: invalidateOrdersAndListings,
  });

  const cancelOrderMutation = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) =>
      ordersApi.cancelOrder(orderId, reason),
    onSuccess: invalidateOrdersAndListings,
  });

  const requestReturnMutation = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      ordersApi.requestOrderReturn(orderId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
  });

  const issueRefundMutation = useMutation({
    mutationFn: ({ orderId, amount }: { orderId: string; amount: number }) =>
      ordersApi.issueOrderRefund(orderId, amount),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
  });

  const transitionEscrowMutation = useMutation({
    mutationFn: ({
      orderId,
      action,
      reason,
      actorName,
      pin,
    }: {
      orderId: string;
      action: "release" | "dispute" | "refund" | "verify_handoff";
      reason?: string;
      actorName?: string;
      pin?: string;
    }) =>
      ordersApi.transitionOrderEscrow(orderId, {
        action,
        reason,
        actorName,
        pin,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      void queryClient.invalidateQueries({ queryKey: ["sellers"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.monetization.all });
    },
  });

  return {
    placeOrderMutation,
    updateOrderStatusMutation,
    cancelOrderMutation,
    requestReturnMutation,
    issueRefundMutation,
    transitionEscrowMutation,
  };
}
