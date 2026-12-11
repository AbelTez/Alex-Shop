import { API_STORAGE_KEYS } from "../../api/client.ts";
import { SEED_LISTINGS } from "../../data/listings.ts";
import {
  DEFAULT_COMMISSION_RULES,
  FREE_PLAN_ACTIVE_LIMIT,
  getBoostTierWeight,
  isBoostCurrentlyActive,
  resolveCommissionRate,
  SEED_BOOST_PURCHASES,
  SEED_MODERATION_AUDIT,
  SEED_PAYOUT_REQUESTS,
  SEED_SUBSCRIPTIONS,
} from "../../data/monetization.ts";
import { SEED_SELLERS } from "../../data/sellers.ts";
import { CATEGORY_TAXONOMY } from "../../data/taxonomy.ts";
import type { Listing } from "../../types/listing.ts";
import type {
  BoostPurchaseRecord,
  CommissionRuleItem,
  ModerationAuditEntry,
  PayoutRequestRecord,
  PlatformRevenueMetrics,
  SellerPlanTier,
  SubscriptionRecord,
} from "../../types/monetization.ts";
import type { SellerProfile } from "../../types/seller.ts";
import { calculateSubOrderCommission } from "../../utils/checkoutHelpers.ts";
import {
  normalizeListingRecord,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import type { OrderRecord } from "./ordersHandlers.ts";

export const SEED_PENDING_MODERATION_LISTINGS: Listing[] = [
  {
    _id: "lst-draft-mod-001",
    slug: "hyundai-tucson-2019-awd-draft",
    name: "2019 Hyundai Tucson AWD — Direct Owner",
    description:
      "Accident-free compact SUV imported with customs clearance papers. Pending verification review of odometer photo.",
    brand: "Hyundai",
    categoryId: "cars",
    category: "Cars",
    fulfillmentType: "contact_seller",
    status: "draft",
    moderationStatus: "pending_review",
    moderationReason: "Awaiting inspector odometer verification photo.",
    sellerId: "seller-motors",
    seller: {
      id: "seller-motors",
      name: "Yonas Tadesse",
      storeName: "Kazanchis Verified Motors",
      slug: "kazanchis-verified-motors",
      city: "Addis Ababa",
      verified: true,
      rating: 4.7,
      responseTime: "Replies in ~15 min",
      phone: "+251-911-246810",
    },
    location: {
      country: "Ethiopia",
      city: "Addis Ababa",
      subCity: "Kazanchis",
    },
    currency: "USD",
    price: 31500,
    originalPrice: null,
    isNegotiable: true,
    condition: "Good",
    contactPhone: "+251-911-246810",
    preferredContactMethod: "both",
    images: [
      {
        url: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=900&q=80",
        altText: "2019 Hyundai Tucson AWD",
      },
    ],
    attributes: {
      make: "Hyundai",
      model: "Tucson",
      year: 2019,
      mileageKm: 58400,
      transmission: "Automatic",
      fuelType: "Petrol",
      bodyType: "SUV",
      condition: "Foreign Used",
      negotiable: true,
    },
    rating: 0,
    numReviews: 0,
    popularityScore: 55,
    tags: ["suv", "hyundai", "kazanchis", "pending-review"],
    createdAt: "2026-12-10T08:40:00.000Z",
  },
  {
    _id: "lst-draft-mod-002",
    slug: "backup-solar-inverter-transfer-switch-draft",
    name: "Backup Solar Inverter & Transfer Switch Setup",
    description:
      "Whole-home hybrid inverter wiring, breaker isolation, and grounding rod certification for Addis compounds.",
    brand: "CleanPipe Electrical",
    categoryId: "electrical",
    category: "Electrical & Solar",
    fulfillmentType: "booking",
    status: "draft",
    moderationStatus: "pending_review",
    moderationReason: "Pending trade permit review before publishing.",
    sellerId: "seller-cleanpipe",
    seller: {
      id: "seller-cleanpipe",
      name: "Mulugeta Kebede",
      storeName: "CleanPipe Addis",
      slug: "cleanpipe-addis",
      city: "Addis Ababa",
      verified: false,
      rating: 4.7,
      responseTime: "Replies within 1h",
      phone: "+251-913-667788",
    },
    location: {
      country: "Ethiopia",
      city: "Addis Ababa",
      subCity: "Bole",
    },
    currency: "USD",
    price: 45,
    originalPrice: null,
    pricingModel: "hourly",
    serviceArea: ["Bole", "Kazanchis", "Yeka"],
    availabilitySlots: ["Tomorrow · 10:00 AM", "Friday · 02:00 PM"],
    durationMinutes: 120,
    images: [
      {
        url: "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=900&q=80",
        altText: "Solar inverter wiring setup",
      },
    ],
    attributes: {
      pricingModel: "Hourly",
      experienceYears: 6,
      licensed: true,
      emergencyCallout: true,
      responseSla: "Same-day",
    },
    rating: 0,
    numReviews: 0,
    popularityScore: 42,
    tags: ["solar", "electrical", "pending-review"],
    createdAt: "2026-12-11T09:15:00.000Z",
  },
];

export function loadInitialListingsWithDrafts(): Listing[] {
  const fallback = [...SEED_LISTINGS, ...SEED_PENDING_MODERATION_LISTINGS];
  const stored = readMockStore<unknown[]>(API_STORAGE_KEYS.LISTINGS, fallback);
  return stored.map(normalizeListingRecord);
}

export function loadBoosts(): BoostPurchaseRecord[] {
  return readMockStore<BoostPurchaseRecord[]>(
    API_STORAGE_KEYS.BOOST_PURCHASES,
    SEED_BOOST_PURCHASES,
  );
}

export function saveBoosts(items: BoostPurchaseRecord[]): BoostPurchaseRecord[] {
  return writeMockStore(API_STORAGE_KEYS.BOOST_PURCHASES, items);
}

export function attachActiveBoostsToListings(
  listings: Listing[],
  boosts: BoostPurchaseRecord[] = loadBoosts(),
): Listing[] {
  const bestBoostByListing = new Map<string, BoostPurchaseRecord>();
  const nowMs = Date.now();

  for (const boost of boosts) {
    if (boost.status !== "active") continue;
    if (!isBoostCurrentlyActive({
      boostId: boost._id,
      tier: boost.tier,
      label: boost.tier,
      startsAt: boost.startsAt,
      expiresAt: boost.expiresAt,
    }, nowMs)) {
      continue;
    }
    const currentBest = bestBoostByListing.get(boost.listingId);
    if (
      !currentBest ||
      getBoostTierWeight(boost.tier) >= getBoostTierWeight(currentBest.tier)
    ) {
      bestBoostByListing.set(boost.listingId, boost);
    }
  }

  return listings.map((listing) => {
    const matched = bestBoostByListing.get(listing._id);
    if (!matched) {
      return isBoostCurrentlyActive(listing.activeBoost, nowMs)
        ? listing
        : listing.activeBoost
          ? { ...listing, activeBoost: undefined }
          : listing;
    }
    const label =
      matched.tier === "vip_spotlight"
        ? "Promoted · VIP"
        : matched.tier === "top_ad"
          ? "Promoted · Top Ad"
          : "Urgent · Promoted";

    return {
      ...listing,
      activeBoost: {
        boostId: matched._id,
        tier: matched.tier,
        label,
        startsAt: matched.startsAt,
        expiresAt: matched.expiresAt,
      },
    };
  });
}

export function loadSellersList(): SellerProfile[] {
  return readMockStore<SellerProfile[]>(API_STORAGE_KEYS.SELLERS, SEED_SELLERS).map(
    (s) => ({
      ...s,
      planTier: s.planTier || (s._id === "seller-rabbit" ? "pro" : "free"),
    }),
  );
}

export function saveSellersList(sellers: SellerProfile[]): SellerProfile[] {
  return writeMockStore(API_STORAGE_KEYS.SELLERS, sellers);
}

export function loadCommissionRulesMap(): Record<string, number> {
  const overrides = readMockStore<Record<string, number>>(
    API_STORAGE_KEYS.COMMISSION_RULES,
    {},
  );
  return { ...DEFAULT_COMMISSION_RULES, ...overrides };
}

export function saveCommissionRulesMap(
  rulesMap: Record<string, number>,
): Record<string, number> {
  return writeMockStore(API_STORAGE_KEYS.COMMISSION_RULES, rulesMap);
}

export function getCommissionRuleItems(
  rulesMap: Record<string, number> = loadCommissionRulesMap(),
): CommissionRuleItem[] {
  return CATEGORY_TAXONOMY.map((cat) => ({
    categoryId: cat.id,
    categoryName: cat.name,
    parentId: cat.parentId,
    fulfillmentType: cat.defaultFulfillmentType,
    rate: rulesMap[cat.id] ?? DEFAULT_COMMISSION_RULES[cat.id] ?? 0.1,
    defaultRate: DEFAULT_COMMISSION_RULES[cat.id] ?? 0.1,
  }));
}

export function loadSubscriptions(): SubscriptionRecord[] {
  return readMockStore<SubscriptionRecord[]>(
    API_STORAGE_KEYS.SUBSCRIPTIONS,
    SEED_SUBSCRIPTIONS,
  );
}

export function saveSubscriptions(
  subs: SubscriptionRecord[],
): SubscriptionRecord[] {
  return writeMockStore(API_STORAGE_KEYS.SUBSCRIPTIONS, subs);
}

export function loadPayoutRequests(): PayoutRequestRecord[] {
  return readMockStore<PayoutRequestRecord[]>(
    API_STORAGE_KEYS.PAYOUT_REQUESTS,
    SEED_PAYOUT_REQUESTS,
  );
}

export function savePayoutRequests(
  payouts: PayoutRequestRecord[],
): PayoutRequestRecord[] {
  return writeMockStore(API_STORAGE_KEYS.PAYOUT_REQUESTS, payouts);
}

export function loadModerationAudit(): ModerationAuditEntry[] {
  return readMockStore<ModerationAuditEntry[]>(
    API_STORAGE_KEYS.MODERATION_AUDIT,
    SEED_MODERATION_AUDIT,
  );
}

export function appendModerationAudit(
  entry: Omit<ModerationAuditEntry, "_id" | "timestamp">,
): ModerationAuditEntry {
  const current = loadModerationAudit();
  const created: ModerationAuditEntry = {
    _id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  writeMockStore(API_STORAGE_KEYS.MODERATION_AUDIT, [created, ...current].slice(0, 300));
  return created;
}

export function countActiveSellerListings(
  listings: Listing[],
  sellerId: string,
  excludeListingId?: string,
): number {
  return listings.filter(
    (item) =>
      item.status === "published" &&
      (item.sellerId === sellerId || item.seller?.id === sellerId) &&
      item._id !== excludeListingId,
  ).length;
}

export function getSellerPlanTier(sellerId: string): SellerPlanTier {
  const seller = loadSellersList().find((s) => s._id === sellerId);
  return seller?.planTier || "free";
}

export function validateSellerPublishingCap({
  listings,
  sellerId,
  excludeListingId,
  targetStatus,
  adminOverride = false,
}: {
  listings: Listing[];
  sellerId: string;
  excludeListingId?: string;
  targetStatus: string;
  adminOverride?: boolean;
}): { allowed: boolean; planTier: SellerPlanTier; currentCount: number; limit: number } {
  const planTier = getSellerPlanTier(sellerId);
  const currentCount = countActiveSellerListings(listings, sellerId, excludeListingId);
  if (
    adminOverride ||
    targetStatus !== "published" ||
    planTier === "pro"
  ) {
    return {
      allowed: true,
      planTier,
      currentCount,
      limit: FREE_PLAN_ACTIVE_LIMIT,
    };
  }
  return {
    allowed: currentCount < FREE_PLAN_ACTIVE_LIMIT,
    planTier,
    currentCount,
    limit: FREE_PLAN_ACTIVE_LIMIT,
  };
}

export function computeSellerPayoutBalances(
  sellerId: string,
  netEarnings: number,
  payouts: PayoutRequestRecord[] = loadPayoutRequests(),
) {
  const sellerPayouts = payouts.filter((p) => p.sellerId === sellerId);
  const paidOutAmount = Number(
    sellerPayouts
      .filter((p) => p.status === "paid" || p.status === "approved")
      .reduce((sum, p) => sum + p.amount, 0)
      .toFixed(2),
  );
  const pendingPayoutAmount = Number(
    sellerPayouts
      .filter((p) => p.status === "pending")
      .reduce((sum, p) => sum + p.amount, 0)
      .toFixed(2),
  );
  const availableBalance = Math.max(
    0,
    Number((netEarnings - paidOutAmount - pendingPayoutAmount).toFixed(2)),
  );
  return {
    netEarnings: Number(netEarnings.toFixed(2)),
    paidOutAmount,
    pendingPayoutAmount,
    availableBalance,
    sellerPayouts,
  };
}

export function computeOrderCommissionForRecord(
  order: OrderRecord,
  rulesMap: Record<string, number>,
): { commission: number; gmvTotal: number } {
  if (order.status === "Cancelled" || order.status === "Refunded") {
    return { commission: 0, gmvTotal: 0 };
  }
  const netOrderGmv = Math.max(
    0,
    (Number(order.totalPrice) || 0) - (Number(order.refundedAmount) || 0),
  );
  if (Array.isArray(order.subOrders) && order.subOrders.length > 0) {
    const activeSubs = order.subOrders.filter(
      (s) => s.status !== "Cancelled" && s.status !== "Refunded",
    );
    const commission = Number(
      activeSubs.reduce((sum, s) => sum + s.platformCommission, 0).toFixed(2),
    );
    return { commission, gmvTotal: Number(netOrderGmv.toFixed(2)) };
  }

  const discountedSubtotal = Math.max(
    0,
    Number(order.subtotal || 0) - Number(order.discount || 0),
  );
  const { platformCommission } = calculateSubOrderCommission(
    discountedSubtotal,
    resolveCommissionRate("fashion", rulesMap),
  );
  return { commission: platformCommission, gmvTotal: Number(netOrderGmv.toFixed(2)) };
}

export function computePlatformRevenueMetrics(
  orders: OrderRecord[],
  boosts: BoostPurchaseRecord[],
  subscriptions: SubscriptionRecord[],
  payouts: PayoutRequestRecord[],
  sellers: SellerProfile[],
  rulesMap: Record<string, number>,
): PlatformRevenueMetrics {
  let commissionRevenue = 0;
  let gmv = 0;
  let commissionOrderCount = 0;

  for (const order of orders) {
    const { commission, gmvTotal } = computeOrderCommissionForRecord(order, rulesMap);
    if (gmvTotal > 0 || commission > 0) {
      commissionOrderCount += 1;
    }
    commissionRevenue += commission;
    gmv += gmvTotal;
  }

  const promotionRevenue = boosts
    .filter((b) => b.status !== "cancelled")
    .reduce((sum, b) => sum + Number(b.amountPaid || 0), 0);

  const activeBoostCount = boosts.filter(
    (b) =>
      b.status === "active" &&
      isBoostCurrentlyActive({
        boostId: b._id,
        tier: b.tier,
        label: b.tier,
        startsAt: b.startsAt,
        expiresAt: b.expiresAt,
      }),
  ).length;

  const subscriptionRevenue = subscriptions
    .filter((s) => s.status !== "cancelled")
    .reduce((sum, s) => sum + Number(s.amountPaid || 0), 0);

  const totalPlatformRevenue = Number(
    (commissionRevenue + promotionRevenue + subscriptionRevenue).toFixed(2),
  );

  const proSellerCount = sellers.filter((s) => s.planTier === "pro").length;
  const freeSellerCount = sellers.length - proSellerCount;

  const pendingPayouts = payouts.filter((p) => p.status === "pending");
  const pendingPayoutsTotal = Number(
    pendingPayouts.reduce((sum, p) => sum + p.amount, 0).toFixed(2),
  );
  const settledPayoutsTotal = Number(
    payouts
      .filter((p) => p.status === "paid" || p.status === "approved")
      .reduce((sum, p) => sum + p.amount, 0)
      .toFixed(2),
  );

  return {
    commissionRevenue: Number(commissionRevenue.toFixed(2)),
    promotionRevenue: Number(promotionRevenue.toFixed(2)),
    subscriptionRevenue: Number(subscriptionRevenue.toFixed(2)),
    totalPlatformRevenue,
    gmv: Number(gmv.toFixed(2)),
    commissionOrderCount,
    activeBoostCount,
    totalBoostPurchases: boosts.length,
    proSellerCount,
    freeSellerCount,
    pendingPayoutsTotal,
    pendingPayoutsCount: pendingPayouts.length,
    settledPayoutsTotal,
  };
}
