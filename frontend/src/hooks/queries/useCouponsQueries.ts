import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as couponsApi from "../../api/couponsApi.ts";
import type { CouponRecord } from "../../api/couponsApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";

export function useCouponsQuery() {
  return useQuery({
    queryKey: queryKeys.coupons.all,
    queryFn: ({ signal }) => couponsApi.getCoupons({ signal }),
  });
}

export function useCouponMutations() {
  const queryClient = useQueryClient();

  const invalidateCoupons = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.coupons.all });
  };

  const createCouponMutation = useMutation({
    mutationFn: (payload: Partial<CouponRecord>) =>
      couponsApi.createCoupon(payload),
    onSuccess: invalidateCoupons,
  });

  const toggleCouponMutation = useMutation({
    mutationFn: (couponId: string) => couponsApi.toggleCoupon(couponId),
    onSuccess: invalidateCoupons,
  });

  const deleteCouponMutation = useMutation({
    mutationFn: (couponId: string) => couponsApi.deleteCoupon(couponId),
    onSuccess: invalidateCoupons,
  });

  return {
    createCouponMutation,
    toggleCouponMutation,
    deleteCouponMutation,
  };
}
