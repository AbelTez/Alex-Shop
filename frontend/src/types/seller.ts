import type { BookingRecord, OfferRecord } from "../api/interactionsApi.ts";
import type { OrderRecord } from "../api/ordersApi.ts";
import type { ReviewRecord } from "../api/reviewsApi.ts";
import type { EscrowStatus } from "./chat.ts";
import type { CurrencyCode, Listing, ServiceBookingCartMeta } from "./listing.ts";
import type {
  BoostPurchaseRecord,
  PayoutRequestRecord,
  SellerPlanBillingCycle,
  SellerPlanTier,
} from "./monetization.ts";

export type SellerAccountType = "individual" | "business";

export type SellerVerificationStatus =
  | "draft"
  | "pending_review"
  | "verified"
  | "rejected";

export type PayoutMethodType = "telebirr" | "cbe" | "bank";

export interface SellerPayoutMethod {
  type: PayoutMethodType;
  accountName: string;
  accountNumber: string;
  bankName?: string;
}

export interface SellerProfile {
  _id: string;
  userId: string;
  slug: string;
  storeName: string;
  ownerName: string;
  accountType: SellerAccountType;
  businessTin?: string;
  bio: string;
  tagline?: string;
  coverImageUrl: string;
  city: string;
  subCity?: string;
  responseTime: string;
  phone: string;
  rating: number;
  numReviews: number;
  joinedAt: string;
  verificationStatus: SellerVerificationStatus;
  verificationReason?: string;
  planTier?: SellerPlanTier;
  planBillingCycle?: SellerPlanBillingCycle;
  planStartedAt?: string;
  payoutMethod: SellerPayoutMethod;
  stats?: {
    views: number;
    saves: number;
    contacts: number;
  };
}

export interface VendorSubOrderItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  image: string;
  sellerId: string;
  sellerName: string;
  categoryId?: string;
  itemType?: "product" | "service_booking";
  serviceBooking?: ServiceBookingCartMeta;
}

export interface VendorSubOrder {
  _id: string;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  status: string;
  trackingNumber: string;
  items: VendorSubOrderItem[];
  subtotal: number;
  discount: number;
  discountedSubtotal: number;
  shippingMethod: string;
  shippingCost: number;
  tax: number;
  commissionRate: number;
  platformCommission: number;
  sellerNetPayout: number;
  total: number;
}

export interface SellerDashboardSnapshot {
  seller: SellerProfile;
  listings: Listing[];
  subOrders: Array<
    VendorSubOrder & {
      parentOrderId: string;
      customerEmail: string;
      createdAt: string;
      parentEscrowStatus?: EscrowStatus;
      parentEscrowHeldAmount?: number;
      handoffVerifiedAt?: string;
      diasporaRecipient?: {
        recipientName: string;
        recipientPhone: string;
        recipientRelationship?: string;
        recipientCity: string;
        recipientSubCity?: string;
        recipientLandmark?: string;
        payerName?: string;
        settlementCurrency: CurrencyCode;
      };
    }
  >;
  offers: OfferRecord[];
  bookings: BookingRecord[];
  metrics: {
    publishedCount: number;
    draftCount: number;
    totalViews: number;
    totalSaves: number;
    totalContacts: number;
    bookingCount: number;
    grossSales: number;
    totalCommission: number;
    netEarnings: number;
  };
  payoutSummary?: {
    netEarnings: number;
    paidOutAmount: number;
    pendingPayoutAmount: number;
    availableBalance: number;
  };
  payoutRequests?: PayoutRequestRecord[];
  activeBoosts?: BoostPurchaseRecord[];
  planUsage?: {
    planTier: SellerPlanTier;
    activeListingCount: number;
    activeListingLimit: number | null;
    remainingSlots: number | null;
  };
}

export interface PublicStorefrontData {
  seller: SellerProfile;
  goods: Listing[];
  services: Listing[];
  reviews: ReviewRecord[];
  ordersCompleted: number;
}

export type ParentOrderRecord = OrderRecord;
