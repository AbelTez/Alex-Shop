import { createContext, useContext } from "react";
import type {
  ApiRequestOptions,
} from "../api/client.ts";
import type {
  OrderFilterParams,
  OrderRecord,
} from "../api/ordersApi.ts";

export interface OrderContextValue {
  orders: OrderRecord[];
  isLoading: boolean;
  error: string | null;
  refreshOrders: (filters?: OrderFilterParams) => Promise<OrderRecord[]>;
  getOrderById: (
    orderId: string,
    options?: ApiRequestOptions,
  ) => Promise<OrderRecord>;
  placeOrder: (payload: Record<string, unknown>) => Promise<OrderRecord>;
  updateOrderStatus: (orderId: string, status: string) => Promise<OrderRecord>;
  cancelOrder: (orderId: string, reason?: string) => Promise<OrderRecord>;
  requestOrderReturn: (
    orderId: string,
    reason: string,
  ) => Promise<OrderRecord>;
  issueOrderRefund: (orderId: string, amount: number) => Promise<OrderRecord>;
}

export const OrderContext = createContext<OrderContextValue | null>(null);

export function useOrders(): OrderContextValue {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error("useOrders must be used within an OrderProvider");
  }
  return context;
}
