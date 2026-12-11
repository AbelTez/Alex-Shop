import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { CouponRecord } from "../mocks/handlers/couponsHandlers.ts";

export type { CouponRecord };

export interface CouponValidationResponse {
  coupon: CouponRecord;
  discountAmount: number;
  freeShipping: boolean;
}

export function getCoupons(
  options: ApiRequestOptions = {},
): Promise<CouponRecord[]> {
  return apiFetch<CouponRecord[]>("/api/coupons", options);
}

export function validateCoupon(
  code: string,
  subtotal = 0,
  options: ApiRequestOptions = {},
): Promise<CouponValidationResponse> {
  return apiFetch<CouponValidationResponse>("/api/coupons/validate", {
    method: "POST",
    body: JSON.stringify({ code, subtotal }),
    ...options,
  });
}

export function createCoupon(
  payload: Partial<CouponRecord>,
  options: ApiRequestOptions = {},
): Promise<CouponRecord> {
  return apiFetch<CouponRecord>("/api/coupons", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function toggleCoupon(
  couponId: string,
  options: ApiRequestOptions = {},
): Promise<CouponRecord> {
  return apiFetch<CouponRecord>(
    `/api/coupons/${encodeURIComponent(couponId)}/toggle`,
    {
      method: "PATCH",
      ...options,
    },
  );
}

export function deleteCoupon(
  couponId: string,
  options: ApiRequestOptions = {},
): Promise<{ deletedId: string }> {
  return apiFetch<{ deletedId: string }>(
    `/api/coupons/${encodeURIComponent(couponId)}`,
    {
      method: "DELETE",
      ...options,
    },
  );
}
