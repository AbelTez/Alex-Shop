import { API_STORAGE_KEYS } from "../api/client.ts";
import { getCategoryById } from "./taxonomy.ts";
import type {
  BoostPackageDefinition,
  BoostPurchaseRecord,
  BoostTier,
  ListingBoostSummary,
  ModerationAuditEntry,
  PayoutRequestRecord,
  SellerPlanBillingCycle,
  SellerPlanDefinition,
  SellerPlanTier,
  SubscriptionRecord,
} from "../types/monetization.ts";

export const FREE_PLAN_ACTIVE_LIMIT = 5;
export const PRO_PLAN_BOOST_DISCOUNT = 0.2;
export const PRO_MONTHLY_PRICE_USD = 29;
export const PRO_ANNUAL_PRICE_USD = 279;

export const DEFAULT_COMMISSION_RATE = 0.1;

export const DEFAULT_COMMISSION_RULES: Readonly<Record<string, number>> = {
  fashion: 0.1,
  "top-wear": 0.1,
  "bottom-wear": 0.1,
  accessories: 0.1,
  electronics: 0.08,
  smartphones: 0.08,
  laptops: 0.08,
  vehicles: 0.03,
  cars: 0.03,
  motorcycles: 0.04,
  services: 0.12,
  plumbing: 0.12,
  electrical: 0.12,
};

export const SELLER_PLANS: Record<SellerPlanTier, SellerPlanDefinition> = {
  free: {
    tier: "free",
    name: "Starter Free",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    activeListingCap: FREE_PLAN_ACTIVE_LIMIT,
    boostDiscountRate: 0,
    tagline: "Launch your storefront with up to 5 active listings across Ethiopia.",
    features: [
      `Up to ${FREE_PLAN_ACTIVE_LIMIT} active published listings`,
      "Supports Buy Now, Contact Seller & Book Service flows",
      "Telebirr, CBE Birr & bank withdrawal payouts",
      "Unlimited saved drafts while preparing inventory",
    ],
  },
  pro: {
    tier: "pro",
    name: "Merchant Pro",
    monthlyPriceUsd: PRO_MONTHLY_PRICE_USD,
    annualPriceUsd: PRO_ANNUAL_PRICE_USD,
    activeListingCap: null,
    boostDiscountRate: PRO_PLAN_BOOST_DISCOUNT,
    tagline: "Scale without caps with 20% off promotions and verified merchant priority.",
    features: [
      "Unlimited active published listings across all categories",
      "Verified Pro store trust badge & storefront elevation",
      "20% instant discount on all Boost & Spotlight packages",
      "Priority listing moderation queue & detailed payout ledger",
    ],
  },
};

export const BOOST_PACKAGES: readonly BoostPackageDefinition[] = [
  {
    tier: "urgent",
    name: "Urgent Badge",
    pillLabel: "Urgent · Promoted",
    tagline: "Fast-sell accent badge & higher priority inside category browse.",
    placementSummary: "Promoted Strip + Urgent Card Pill",
    reachMultiplierLabel: "+2.4x reach",
    projectedViewsPerDay: { min: 150, max: 300 },
    durations: [
      { days: 3, priceUsd: 4 },
      { days: 7, priceUsd: 8 },
      { days: 14, priceUsd: 14 },
    ],
  },
  {
    tier: "top_ad",
    name: "Top Ad Placement",
    pillLabel: "Promoted · Top Ad",
    tagline: "Pinned in the promoted spotlight bar above organic search results.",
    placementSummary: "Category Top Promoted Slot",
    reachMultiplierLabel: "+4.5x reach",
    projectedViewsPerDay: { min: 220, max: 420 },
    durations: [
      { days: 7, priceUsd: 15 },
      { days: 14, priceUsd: 25 },
      { days: 30, priceUsd: 45 },
    ],
  },
  {
    tier: "vip_spotlight",
    name: "VIP Spotlight",
    pillLabel: "Promoted · VIP",
    tagline: "Maximum multi-category spotlight placement with amber-gold card highlight.",
    placementSummary: "Priority VIP Spotlight Slot",
    reachMultiplierLabel: "+8.0x reach",
    projectedViewsPerDay: { min: 450, max: 900 },
    durations: [
      { days: 7, priceUsd: 35 },
      { days: 14, priceUsd: 60 },
      { days: 30, priceUsd: 95 },
    ],
  },
];

export const MODERATION_REASON_PRESETS: readonly string[] = [
  "Approved — photos, specs, and pricing verified.",
  "Unclear or watermarked product photography.",
  "Missing required category specifications or serial verification.",
  "Price discrepancy or unrealistic placeholder amount.",
  "Duplicate listing or restricted marketplace item.",
  "Incomplete service coverage area or license details.",
];

export function getBoostPackage(tier: BoostTier): BoostPackageDefinition {
  return (
    BOOST_PACKAGES.find((pkg) => pkg.tier === tier) || BOOST_PACKAGES[1]
  );
}

export function getBoostTierWeight(tier: BoostTier | undefined): number {
  switch (tier) {
    case "vip_spotlight":
      return 3;
    case "top_ad":
      return 2;
    case "urgent":
      return 1;
    default:
      return 0;
  }
}

export function isBoostCurrentlyActive(
  boost: ListingBoostSummary | undefined | null,
  nowMs = Date.now(),
): boolean {
  if (!boost?.expiresAt) return false;
  const expiresMs = new Date(boost.expiresAt).getTime();
  return Number.isFinite(expiresMs) && expiresMs > nowMs;
}

export function calculateBoostQuote(
  tier: BoostTier,
  durationDays: number,
  sellerPlan: SellerPlanTier = "free",
  nowDate = new Date(),
): {
  basePriceUsd: number;
  discountUsd: number;
  finalPriceUsd: number;
  projectedViewsMin: number;
  projectedViewsMax: number;
  startsAt: string;
  expiresAt: string;
  pillLabel: string;
} {
  const pkg = getBoostPackage(tier);
  const option =
    pkg.durations.find((d) => d.days === durationDays) || pkg.durations[0];
  const basePriceUsd = option.priceUsd;
  const discountRate = sellerPlan === "pro" ? PRO_PLAN_BOOST_DISCOUNT : 0;
  const discountUsd = Number((basePriceUsd * discountRate).toFixed(2));
  const finalPriceUsd = Number(Math.max(0, basePriceUsd - discountUsd).toFixed(2));

  const startsAt = nowDate.toISOString();
  const expiresAt = new Date(
    nowDate.getTime() + option.days * 24 * 60 * 60 * 1000,
  ).toISOString();

  return {
    basePriceUsd,
    discountUsd,
    finalPriceUsd,
    projectedViewsMin: pkg.projectedViewsPerDay.min * option.days,
    projectedViewsMax: pkg.projectedViewsPerDay.max * option.days,
    startsAt,
    expiresAt,
    pillLabel: pkg.pillLabel,
  };
}

export function calculatePlanUpgradeQuote(
  billingCycle: SellerPlanBillingCycle,
): {
  amountUsd: number;
  savingsNote: string;
} {
  if (billingCycle === "annual") {
    return {
      amountUsd: PRO_ANNUAL_PRICE_USD,
      savingsNote: "Save 20% vs monthly billing",
    };
  }
  return {
    amountUsd: PRO_MONTHLY_PRICE_USD,
    savingsNote: "Cancel anytime · instant unlimited slots",
  };
}

/**
 * Reads live admin-configured category take-rates safely without pulling MSW
 * runtime dependencies into pure cart/checkout helpers.
 */
export function readStoredCommissionRules(): Record<string, number> {
  if (typeof window === "undefined" || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(API_STORAGE_KEYS.COMMISSION_RULES);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0 && num <= 0.5) {
        clean[k.toLowerCase()] = num;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function resolveCommissionRate(
  categoryIdOrSlug: string | undefined,
  overrideRates?: Readonly<Record<string, number>>,
): number {
  const key = String(categoryIdOrSlug || "").trim().toLowerCase();
  if (!key) return DEFAULT_COMMISSION_RATE;

  const liveMap = overrideRates ?? readStoredCommissionRules();
  if (key in liveMap) return liveMap[key];
  if (key in DEFAULT_COMMISSION_RULES) return DEFAULT_COMMISSION_RULES[key];

  const categoryNode = getCategoryById(key);
  if (categoryNode) {
    const nodeId = categoryNode.id.toLowerCase();
    if (nodeId in liveMap) return liveMap[nodeId];
    if (nodeId in DEFAULT_COMMISSION_RULES) return DEFAULT_COMMISSION_RULES[nodeId];
    if (categoryNode.parentId) {
      const parentKey = categoryNode.parentId.toLowerCase();
      if (parentKey in liveMap) return liveMap[parentKey];
      if (parentKey in DEFAULT_COMMISSION_RULES) {
        return DEFAULT_COMMISSION_RULES[parentKey];
      }
    }
  }

  return DEFAULT_COMMISSION_RATE;
}

export const SEED_BOOST_PURCHASES: BoostPurchaseRecord[] = [
  {
    _id: "bst-seed-001",
    listingId: "prod-001",
    listingName: "Urban Tailored Bomber Jacket",
    categoryId: "top-wear",
    sellerId: "seller-rabbit",
    sellerName: "Rabbit Flagship",
    tier: "top_ad",
    durationDays: 7,
    basePriceUsd: 15,
    discountUsd: 3,
    amountPaid: 12,
    paymentMethod: "CBE Birr",
    status: "active",
    projectedViewsMin: 1540,
    projectedViewsMax: 2940,
    startsAt: "2026-12-01T08:00:00.000Z",
    expiresAt: "2027-12-31T23:59:59.000Z",
    createdAt: "2026-12-01T08:00:00.000Z",
  },
  {
    _id: "bst-seed-002",
    listingId: "lst-phone-001",
    listingName: "Samsung Galaxy S24 Ultra 5G (Factory Unlocked)",
    categoryId: "smartphones",
    sellerId: "seller-techpulse",
    sellerName: "Bole Tech Hub",
    tier: "vip_spotlight",
    durationDays: 14,
    basePriceUsd: 60,
    discountUsd: 0,
    amountPaid: 60,
    paymentMethod: "Telebirr",
    status: "active",
    projectedViewsMin: 6300,
    projectedViewsMax: 12600,
    startsAt: "2026-12-05T10:00:00.000Z",
    expiresAt: "2027-12-31T23:59:59.000Z",
    createdAt: "2026-12-05T10:00:00.000Z",
  },
];

export const SEED_SUBSCRIPTIONS: SubscriptionRecord[] = [
  {
    _id: "sub-seed-001",
    sellerId: "seller-rabbit",
    sellerName: "Rabbit Flagship",
    planTier: "pro",
    billingCycle: "monthly",
    amountPaid: PRO_MONTHLY_PRICE_USD,
    paymentMethod: "CBE Birr",
    status: "active",
    startedAt: "2026-11-15T10:00:00.000Z",
    renewsAt: "2027-11-15T10:00:00.000Z",
  },
];

export const SEED_PAYOUT_REQUESTS: PayoutRequestRecord[] = [
  {
    _id: "pay-seed-001",
    sellerId: "seller-rabbit",
    sellerName: "Rabbit Flagship",
    sellerSlug: "rabbit-flagship",
    amount: 108,
    methodType: "cbe",
    accountName: "Rabbit Atelier PLC",
    accountNumber: "1000294810293",
    bankName: "Commercial Bank of Ethiopia",
    status: "paid",
    requestedAt: "2026-12-02T11:30:00.000Z",
    processedAt: "2026-12-03T09:15:00.000Z",
    payoutReference: "CBE-TX-902841",
    adminNote: "Settled net proceeds for ORD-100241.",
  },
  {
    _id: "pay-seed-002",
    sellerId: "seller-rabbit",
    sellerName: "Rabbit Flagship",
    sellerSlug: "rabbit-flagship",
    amount: 45,
    methodType: "cbe",
    accountName: "Rabbit Atelier PLC",
    accountNumber: "1000294810293",
    bankName: "Commercial Bank of Ethiopia",
    status: "pending",
    requestedAt: "2026-12-10T14:15:00.000Z",
  },
];

export const SEED_MODERATION_AUDIT: ModerationAuditEntry[] = [
  {
    _id: "mod-seed-001",
    timestamp: "2026-12-01T09:20:00.000Z",
    targetType: "listing",
    targetId: "lst-phone-001",
    targetName: "Samsung Galaxy S24 Ultra 5G (Factory Unlocked)",
    sellerId: "seller-techpulse",
    sellerName: "Bole Tech Hub",
    action: "approve_listing",
    previousStatus: "draft",
    nextStatus: "published",
    reason: "Approved — IMEI check and warranty details verified.",
    actorName: "Store Admin",
  },
  {
    _id: "mod-seed-002",
    timestamp: "2026-12-04T15:05:00.000Z",
    targetType: "seller",
    targetId: "seller-techpulse",
    targetName: "Bole Tech Hub",
    sellerId: "seller-techpulse",
    sellerName: "Bole Tech Hub",
    action: "approve_seller",
    previousStatus: "pending_review",
    nextStatus: "verified",
    reason: "Showroom inspection and IMEI clean-title pledge verified.",
    actorName: "Store Admin",
  },
];
