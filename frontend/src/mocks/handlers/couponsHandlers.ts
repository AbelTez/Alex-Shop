import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { applyMockDelay, readMockStore, writeMockStore } from "../storage.ts";

export interface CouponRecord {
  _id: string;
  code: string;
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  minSubtotal: number;
  active: boolean;
  expiresAt: string;
}

const SEED_COUPONS: CouponRecord[] = [
  {
    _id: "cpn-1",
    code: "WELCOME10",
    type: "percent",
    value: 10,
    minSubtotal: 0,
    active: true,
    expiresAt: "2027-12-31T23:59:59.000Z",
  },
  {
    _id: "cpn-2",
    code: "SAVE20",
    type: "fixed",
    value: 20,
    minSubtotal: 120,
    active: true,
    expiresAt: "2027-12-31T23:59:59.000Z",
  },
  {
    _id: "cpn-3",
    code: "FREESHIP",
    type: "free_shipping",
    value: 0,
    minSubtotal: 0,
    active: true,
    expiresAt: "2027-12-31T23:59:59.000Z",
  },
];

function loadCoupons(): CouponRecord[] {
  return readMockStore<CouponRecord[]>(API_STORAGE_KEYS.COUPONS, SEED_COUPONS);
}

export const couponsHandlers = [
  http.get("/api/coupons", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(loadCoupons());
  }),

  http.post("/api/coupons/validate", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { code?: string; subtotal?: number };
    const normalized = String(body?.code || "").trim().toUpperCase();
    const subtotal = Number(body?.subtotal || 0);
    const coupon = loadCoupons().find((item) => item.code === normalized);

    if (!coupon || !coupon.active) {
      return HttpResponse.json(
        { message: "Invalid or inactive promo code", code: "INVALID_COUPON" },
        { status: 404 },
      );
    }
    if (new Date(coupon.expiresAt).getTime() < Date.now()) {
      return HttpResponse.json(
        { message: "This promo code has expired", code: "EXPIRED_COUPON" },
        { status: 400 },
      );
    }
    if (subtotal < coupon.minSubtotal) {
      return HttpResponse.json(
        {
          message: `Minimum order of $${coupon.minSubtotal.toFixed(2)} required for ${coupon.code}`,
          code: "MIN_SUBTOTAL_NOT_MET",
        },
        { status: 400 },
      );
    }

    let discountAmount = 0;
    if (coupon.type === "percent") {
      discountAmount = Number(((subtotal * coupon.value) / 100).toFixed(2));
    } else if (coupon.type === "fixed") {
      discountAmount = Math.min(subtotal, coupon.value);
    }

    return HttpResponse.json({
      coupon,
      discountAmount,
      freeShipping: coupon.type === "free_shipping",
    });
  }),

  http.post("/api/coupons", async ({ request }) => {
    await applyMockDelay(request);
    const payload = (await request.json()) as Partial<CouponRecord>;
    const coupons = loadCoupons();
    const code = String(payload?.code || "").trim().toUpperCase();

    if (!code) {
      return HttpResponse.json(
        { message: "Coupon code is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (coupons.some((item) => item.code === code)) {
      return HttpResponse.json(
        { message: "Coupon code already exists", code: "DUPLICATE_COUPON" },
        { status: 409 },
      );
    }

    const nextCoupon: CouponRecord = {
      _id: `cpn-${Date.now()}`,
      active: true,
      minSubtotal: 0,
      expiresAt: "2027-12-31T23:59:59.000Z",
      type: "percent",
      value: 10,
      ...payload,
      code,
    };

    writeMockStore(API_STORAGE_KEYS.COUPONS, [nextCoupon, ...coupons]);
    return HttpResponse.json(nextCoupon, { status: 201 });
  }),

  http.patch("/api/coupons/:id/toggle", async ({ params, request }) => {
    await applyMockDelay(request);
    const coupons = loadCoupons();
    const idx = coupons.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Coupon not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    const next = [...coupons];
    next[idx] = { ...next[idx], active: !next[idx].active };
    writeMockStore(API_STORAGE_KEYS.COUPONS, next);
    return HttpResponse.json(next[idx]);
  }),

  http.delete("/api/coupons/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const coupons = loadCoupons();
    writeMockStore(
      API_STORAGE_KEYS.COUPONS,
      coupons.filter((item) => item._id !== params.id),
    );
    return HttpResponse.json({ deletedId: params.id });
  }),
];
