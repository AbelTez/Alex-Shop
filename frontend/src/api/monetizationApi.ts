import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { Listing } from "../types/listing.ts";
import type {
  BoostPurchaseRecord,
  BoostTier,
  CommissionRuleItem,
  MonetizationDashboardData,
  PayoutRequestRecord,
  PayoutStatus,
  SellerPlanBillingCycle,
  SubscriptionRecord,
} from "../types/monetization.ts";
import type { SellerProfile } from "../types/seller.ts";

export function getMonetizationDashboard(
  options: ApiRequestOptions = {},
): Promise<MonetizationDashboardData> {
  return apiFetch<MonetizationDashboardData>(
    "/api/monetization/dashboard",
    options,
  );
}

export function getCommissionRules(
  options: ApiRequestOptions = {},
): Promise<CommissionRuleItem[]> {
  return apiFetch<CommissionRuleItem[]>(
    "/api/monetization/commission-rules",
    options,
  );
}

export function updateCommissionRule(
  categoryId: string,
  rate: number,
  options: ApiRequestOptions = {},
): Promise<CommissionRuleItem[]> {
  return apiFetch<CommissionRuleItem[]>(
    `/api/monetization/commission-rules/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ rate }),
      ...options,
    },
  );
}

export function getBoosts(
  options: ApiRequestOptions = {},
): Promise<BoostPurchaseRecord[]> {
  return apiFetch<BoostPurchaseRecord[]>("/api/monetization/boosts", options);
}

export function purchaseBoostPackage(
  payload: {
    listingId: string;
    tier: BoostTier;
    durationDays: number;
    paymentMethod?: BoostPurchaseRecord["paymentMethod"];
  },
  options: ApiRequestOptions = {},
): Promise<{ boost: BoostPurchaseRecord; listing: Listing }> {
  return apiFetch<{ boost: BoostPurchaseRecord; listing: Listing }>(
    "/api/monetization/boosts",
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export function upgradeSellerPlan(
  payload: {
    sellerId: string;
    billingCycle: SellerPlanBillingCycle;
    paymentMethod?: SubscriptionRecord["paymentMethod"];
  },
  options: ApiRequestOptions = {},
): Promise<{ seller: SellerProfile; subscription: SubscriptionRecord }> {
  return apiFetch<{ seller: SellerProfile; subscription: SubscriptionRecord }>(
    "/api/monetization/subscriptions/upgrade",
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export function getPayoutRequests(
  sellerId?: string,
  options: ApiRequestOptions = {},
): Promise<PayoutRequestRecord[]> {
  const qs = sellerId ? `?sellerId=${encodeURIComponent(sellerId)}` : "";
  return apiFetch<PayoutRequestRecord[]>(
    `/api/monetization/payouts${qs}`,
    options,
  );
}

export function requestSellerPayout(
  payload: {
    sellerId: string;
    amount: number;
    note?: string;
  },
  options: ApiRequestOptions = {},
): Promise<PayoutRequestRecord> {
  return apiFetch<PayoutRequestRecord>("/api/monetization/payouts", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function resolvePayoutRequest(
  payoutId: string,
  payload: {
    status: PayoutStatus;
    adminNote?: string;
    payoutReference?: string;
  },
  options: ApiRequestOptions = {},
): Promise<PayoutRequestRecord> {
  return apiFetch<PayoutRequestRecord>(
    `/api/monetization/payouts/${encodeURIComponent(payoutId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}
