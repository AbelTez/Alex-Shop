import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

const SEED_COUPONS = [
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

function loadCoupons() {
  return readApiStorage(API_STORAGE_KEYS.COUPONS, SEED_COUPONS);
}

export function getCoupons(options = {}) {
  return simulateNetwork(() => loadCoupons(), options);
}

export function validateCoupon(code, subtotal = 0, options = {}) {
  return simulateNetwork(() => {
    const normalized = String(code || "").trim().toUpperCase();
    const coupon = loadCoupons().find((item) => item.code === normalized);

    if (!coupon || !coupon.active) {
      throw new ApiError(404, "Invalid or inactive promo code", "INVALID_COUPON");
    }
    if (new Date(coupon.expiresAt).getTime() < Date.now()) {
      throw new ApiError(400, "This promo code has expired", "EXPIRED_COUPON");
    }
    if (subtotal < coupon.minSubtotal) {
      throw new ApiError(
        400,
        `Minimum order of $${coupon.minSubtotal.toFixed(2)} required for ${coupon.code}`,
        "MIN_SUBTOTAL_NOT_MET",
      );
    }

    let discountAmount = 0;
    if (coupon.type === "percent") {
      discountAmount = Number(((subtotal * coupon.value) / 100).toFixed(2));
    } else if (coupon.type === "fixed") {
      discountAmount = Math.min(subtotal, coupon.value);
    }

    return {
      coupon,
      discountAmount,
      freeShipping: coupon.type === "free_shipping",
    };
  }, options);
}

export function createCoupon(payload, options = {}) {
  return simulateNetwork(() => {
    const coupons = loadCoupons();
    const code = String(payload?.code || "").trim().toUpperCase();
    if (!code) {
      throw new ApiError(400, "Coupon code is required", "VALIDATION_ERROR");
    }
    if (coupons.some((item) => item.code === code)) {
      throw new ApiError(409, "Coupon code already exists", "DUPLICATE_COUPON");
    }

    const nextCoupon = {
      _id: `cpn-${Date.now()}`,
      active: true,
      minSubtotal: 0,
      expiresAt: "2027-12-31T23:59:59.000Z",
      ...payload,
      code,
    };
    writeApiStorage(API_STORAGE_KEYS.COUPONS, [nextCoupon, ...coupons]);
    return nextCoupon;
  }, options);
}

export function toggleCoupon(couponId, options = {}) {
  return simulateNetwork(() => {
    const coupons = loadCoupons();
    const idx = coupons.findIndex((item) => item._id === couponId);
    if (idx === -1) {
      throw new ApiError(404, "Coupon not found", "NOT_FOUND");
    }
    const next = [...coupons];
    next[idx] = { ...next[idx], active: !next[idx].active };
    writeApiStorage(API_STORAGE_KEYS.COUPONS, next);
    return next[idx];
  }, options);
}

export function deleteCoupon(couponId, options = {}) {
  return simulateNetwork(() => {
    const coupons = loadCoupons();
    writeApiStorage(
      API_STORAGE_KEYS.COUPONS,
      coupons.filter((item) => item._id !== couponId),
    );
    return { deletedId: couponId };
  }, options);
}
