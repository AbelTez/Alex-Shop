import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { OrderRecord } from "../mocks/handlers/ordersHandlers.ts";

export type { OrderRecord };

export interface OrderFilterParams {
  email?: string;
  status?: string;
  search?: string;
}

export function getOrders(
  { email = "", status = "", search = "" }: OrderFilterParams = {},
  options: ApiRequestOptions = {},
): Promise<OrderRecord[]> {
  const sp = new URLSearchParams();
  if (email) sp.set("email", email);
  if (status) sp.set("status", status);
  if (search) sp.set("search", search);
  const qs = sp.toString();
  return apiFetch<OrderRecord[]>(`/api/orders${qs ? `?${qs}` : ""}`, options);
}

export function getOrderById(
  orderId: string,
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}`,
    options,
  );
}

export function createOrder(
  payload: Record<string, unknown>,
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function updateOrderStatus(
  orderId: string,
  status: string,
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
      ...options,
    },
  );
}

export function cancelOrder(
  orderId: string,
  reason = "Customer requested cancellation",
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
      ...options,
    },
  );
}

export async function hasPurchasedProduct(
  email: string,
  productId: string,
  options: ApiRequestOptions = {},
): Promise<boolean> {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !productId) return false;
  const sp = new URLSearchParams({
    email: normalizedEmail,
    productId,
  });
  const res = await apiFetch<{ hasPurchased: boolean }>(
    `/api/orders/check-purchase?${sp.toString()}`,
    { delayMs: 50, ...options },
  );
  return Boolean(res.hasPurchased);
}

export function requestOrderReturn(
  orderId: string,
  reason: string,
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/return`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
      ...options,
    },
  );
}

export function issueOrderRefund(
  orderId: string,
  amount: number,
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/refund`,
    {
      method: "POST",
      body: JSON.stringify({ amount }),
      ...options,
    },
  );
}

export function transitionOrderEscrow(
  orderId: string,
  payload: {
    action: "release" | "dispute" | "refund" | "verify_handoff";
    reason?: string;
    actorName?: string;
    pin?: string;
  },
  options: ApiRequestOptions = {},
): Promise<OrderRecord> {
  return apiFetch<OrderRecord>(
    `/api/orders/${encodeURIComponent(orderId)}/escrow`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}
