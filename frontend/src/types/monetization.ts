export type BoostTier = "urgent" | "top_ad" | "vip_spotlight";

export type BoostStatus = "active" | "expired" | "cancelled";

export type SellerPlanTier = "free" | "pro";

export type SellerPlanBillingCycle = "monthly" | "annual";

export type PayoutStatus = "pending" | "approved" | "paid" | "rejected";

export type ModerationStatus = "pending_review" | "approved" | "rejected";

export type ModerationActionType =
  | "approve_listing"
  | "reject_listing"
  | "pause_listing"
  | "approve_seller"
  | "reject_seller";

export interface BoostDurationOption {
  days: number;
  priceUsd: number;
}

export interface BoostPackageDefinition {
  tier: BoostTier;
  name: string;
  pillLabel: string;
  tagline: string;
  placementSummary: string;
  reachMultiplierLabel: string;
  projectedViewsPerDay: { min: number; max: number };
  durations: BoostDurationOption[];
}

export interface ListingBoostSummary {
  boostId: string;
  tier: BoostTier;
  label: string;
  startsAt: string;
  expiresAt: string;
}

export interface BoostPurchaseRecord {
  _id: string;
  listingId: string;
  listingName: string;
  categoryId: string;
  sellerId: string;
  sellerName: string;
  tier: BoostTier;
  durationDays: number;
  basePriceUsd: number;
  discountUsd: number;
  amountPaid: number;
  paymentMethod: "Telebirr" | "CBE Birr" | "Card" | "Admin Credit";
  status: BoostStatus;
  projectedViewsMin: number;
  projectedViewsMax: number;
  startsAt: string;
  expiresAt: string;
  createdAt: string;
}

export interface SellerPlanDefinition {
  tier: SellerPlanTier;
  name: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  activeListingCap: number | null;
  boostDiscountRate: number;
  tagline: string;
  features: string[];
}

export interface SubscriptionRecord {
  _id: string;
  sellerId: string;
  sellerName: string;
  planTier: SellerPlanTier;
  billingCycle: SellerPlanBillingCycle;
  amountPaid: number;
  paymentMethod: "Telebirr" | "CBE Birr" | "Card" | "Admin Credit";
  status: "active" | "cancelled";
  startedAt: string;
  renewsAt: string;
}

export interface PayoutRequestRecord {
  _id: string;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  amount: number;
  methodType: "telebirr" | "cbe" | "bank";
  accountName: string;
  accountNumber: string;
  bankName?: string;
  status: PayoutStatus;
  requestedAt: string;
  processedAt?: string;
  adminNote?: string;
  payoutReference?: string;
}

export interface ModerationAuditEntry {
  _id: string;
  timestamp: string;
  targetType: "listing" | "seller";
  targetId: string;
  targetName: string;
  sellerId?: string;
  sellerName?: string;
  action: ModerationActionType;
  previousStatus?: string;
  nextStatus: string;
  reason: string;
  actorName: string;
}

export interface CommissionRuleItem {
  categoryId: string;
  categoryName: string;
  parentId: string | null;
  fulfillmentType: "buy_now" | "contact_seller" | "booking";
  rate: number;
  defaultRate: number;
}

export interface PlatformRevenueMetrics {
  commissionRevenue: number;
  promotionRevenue: number;
  subscriptionRevenue: number;
  totalPlatformRevenue: number;
  gmv: number;
  commissionOrderCount: number;
  activeBoostCount: number;
  totalBoostPurchases: number;
  proSellerCount: number;
  freeSellerCount: number;
  pendingPayoutsTotal: number;
  pendingPayoutsCount: number;
  settledPayoutsTotal: number;
}

export interface MonetizationDashboardData {
  revenue: PlatformRevenueMetrics;
  commissionRules: CommissionRuleItem[];
  boosts: BoostPurchaseRecord[];
  subscriptions: SubscriptionRecord[];
  payouts: PayoutRequestRecord[];
}
