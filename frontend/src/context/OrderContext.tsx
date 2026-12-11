import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, type ReactNode } from "react";
import * as ordersApi from "../api/ordersApi.ts";
import type { OrderFilterParams } from "../api/ordersApi.ts";
import {
  useOrderMutations,
  useOrdersQuery,
} from "../hooks/queries/useOrdersQueries.ts";
import { queryKeys } from "../lib/queryClient.ts";
import { OrderContext } from "./orderContext.ts";

/**
 * Provides order listing and fulfillment actions powered by TanStack Query.
 */
export function OrderProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const ordersQuery = useOrdersQuery({});
  const {
    placeOrderMutation,
    updateOrderStatusMutation,
    cancelOrderMutation,
    requestReturnMutation,
    issueRefundMutation,
  } = useOrderMutations();

  const orders = useMemo(() => ordersQuery.data || [], [ordersQuery.data]);

  const refreshOrders = useCallback(
    async (filters: OrderFilterParams = {}) => {
      if (Object.keys(filters).length > 0) {
        return queryClient.fetchQuery({
          queryKey: queryKeys.orders.list(filters),
          queryFn: ({ signal }) => ordersApi.getOrders(filters, { signal }),
        });
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      return orders;
    },
    [queryClient, orders],
  );

  const placeOrder = useCallback(
    (payload: Record<string, unknown>) =>
      placeOrderMutation.mutateAsync(payload),
    [placeOrderMutation],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: string) =>
      updateOrderStatusMutation.mutateAsync({ orderId, status }),
    [updateOrderStatusMutation],
  );

  const cancelOrder = useCallback(
    (orderId: string, reason?: string) =>
      cancelOrderMutation.mutateAsync({ orderId, reason }),
    [cancelOrderMutation],
  );

  const requestOrderReturn = useCallback(
    (orderId: string, reason: string) =>
      requestReturnMutation.mutateAsync({ orderId, reason }),
    [requestReturnMutation],
  );

  const issueOrderRefund = useCallback(
    (orderId: string, amount: number) =>
      issueRefundMutation.mutateAsync({ orderId, amount }),
    [issueRefundMutation],
  );

  const error = ordersQuery.error
    ? (ordersQuery.error as Error).message || "Failed to load orders"
    : null;

  const value = useMemo(
    () => ({
      orders,
      isLoading: ordersQuery.isPending,
      error,
      refreshOrders,
      getOrderById: ordersApi.getOrderById,
      placeOrder,
      updateOrderStatus,
      cancelOrder,
      requestOrderReturn,
      issueOrderRefund,
    }),
    [
      orders,
      ordersQuery.isPending,
      error,
      refreshOrders,
      placeOrder,
      updateOrderStatus,
      cancelOrder,
      requestOrderReturn,
      issueOrderRefund,
    ],
  );

  return (
    <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
  );
}
