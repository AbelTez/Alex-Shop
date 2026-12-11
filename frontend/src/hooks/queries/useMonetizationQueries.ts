import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as monetizationApi from "../../api/monetizationApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";
import type {
  BoostPurchaseRecord,
  BoostTier,
  PayoutStatus,
  SellerPlanBillingCycle,
  SubscriptionRecord,
} from "../../types/monetization.ts";

export function useMonetizationDashboardQuery() {
  return useQuery({
    queryKey: queryKeys.monetization.dashboard,
    queryFn: ({ signal }) =>
      monetizationApi.getMonetizationDashboard({ signal }),
  });
}

export function useCommissionRulesQuery() {
  return useQuery({
    queryKey: queryKeys.monetization.commissionRules,
    queryFn: ({ signal }) => monetizationApi.getCommissionRules({ signal }),
  });
}

export function useMonetizationMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.monetization.all });
    void queryClient.invalidateQueries({ queryKey: ["sellers"] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.listings.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
  };

  const updateCommissionRuleMutation = useMutation({
    mutationFn: ({ categoryId, rate }: { categoryId: string; rate: number }) =>
      monetizationApi.updateCommissionRule(categoryId, rate),
    onSuccess: invalidateAll,
  });

  const purchaseBoostMutation = useMutation({
    mutationFn: (payload: {
      listingId: string;
      tier: BoostTier;
      durationDays: number;
      paymentMethod?: BoostPurchaseRecord["paymentMethod"];
    }) => monetizationApi.purchaseBoostPackage(payload),
    onSuccess: invalidateAll,
  });

  const upgradeSellerPlanMutation = useMutation({
    mutationFn: (payload: {
      sellerId: string;
      billingCycle: SellerPlanBillingCycle;
      paymentMethod?: SubscriptionRecord["paymentMethod"];
    }) => monetizationApi.upgradeSellerPlan(payload),
    onSuccess: invalidateAll,
  });

  const requestPayoutMutation = useMutation({
    mutationFn: (payload: { sellerId: string; amount: number; note?: string }) =>
      monetizationApi.requestSellerPayout(payload),
    onSuccess: invalidateAll,
  });

  const resolvePayoutMutation = useMutation({
    mutationFn: ({
      payoutId,
      status,
      adminNote,
      payoutReference,
    }: {
      payoutId: string;
      status: PayoutStatus;
      adminNote?: string;
      payoutReference?: string;
    }) =>
      monetizationApi.resolvePayoutRequest(payoutId, {
        status,
        adminNote,
        payoutReference,
      }),
    onSuccess: invalidateAll,
  });

  return {
    updateCommissionRuleMutation,
    purchaseBoostMutation,
    upgradeSellerPlanMutation,
    requestPayoutMutation,
    resolvePayoutMutation,
  };
}
