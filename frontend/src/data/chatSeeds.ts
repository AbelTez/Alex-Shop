import type {
  ChatThread,
  EscrowRecord,
  ListingReportCategory,
  ListingReportRecord,
} from "../types/chat.ts";
import { convertCurrencyAmount } from "../utils/currencyHelpers.ts";
import {
  buildEscrowHandoffPayload,
  generateSixDigitPin,
} from "../utils/qrSvg.ts";

export const SELLER_CANNED_REPLIES: readonly string[] = [
  "Yes, this item is available for inspection today in Addis.",
  "Lowest acceptable cash/escrow price is listed in my counter offer.",
  "Happy to settle through Rabbit Managed Escrow Checkout for buyer protection.",
  "Same-day courier delivery across Bole, Kazanchis, and Yeka is included.",
];

export const SAMPLE_CHAT_ATTACHMENTS: ReadonlyArray<{
  label: string;
  url: string;
}> = [
  {
    label: "Device Serial / Battery Proof",
    url: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&q=80",
  },
  {
    label: "Vehicle Service Book",
    url: "https://images.unsplash.com/photo-1549317661-bd82d8ce0db2?w=800&q=80",
  },
];

export interface TrustBadgeExplanation {
  id: string;
  title: string;
  summary: string;
  guarantees: string[];
}

export const TRUST_BADGE_LEGEND: readonly TrustBadgeExplanation[] = [
  {
    id: "verified_seller",
    title: "Verified Seller",
    summary: "Government ID, trade license, and Telebirr/CBE payout verified.",
    guarantees: [
      "Identity and business TIN reviewed by Rabbit Moderation Desk.",
      "Verified local phone number and business pickup address.",
    ],
  },
  {
    id: "merchant_pro",
    title: "Merchant Pro",
    summary: "Established active storefront with SLA compliance.",
    guarantees: [
      "Prioritized dispute resolution and verified store history.",
      "High fulfillment SLA and multi-item catalog track record.",
    ],
  },
  {
    id: "escrow_protected",
    title: "Rabbit Escrow Protection",
    summary: "Managed checkout holds payment until confirmation.",
    guarantees: [
      "Funds remain held in platform escrow during shipping or meetup handoff.",
      "Buyer can confirm delivery release OR open a dispute for admin refund.",
    ],
  },
];

export const REPORT_CATEGORY_OPTIONS: ReadonlyArray<{
  value: ListingReportCategory;
  label: string;
}> = [
  { value: "scam_prepayment", label: "Asked for off-platform prepayment / deposit" },
  { value: "misleading_price", label: "Misleading price or wrong specs" },
  { value: "counterfeit", label: "Counterfeit or stolen goods concern" },
  { value: "prohibited_item", label: "Prohibited item or spam duplicate" },
  { value: "other", label: "Other policy violation" },
];

const OFF_PLATFORM_RISK_PATTERNS: ReadonlyArray<{
  label: string;
  regex: RegExp;
}> = [
  { label: "off-platform wire/transfer", regex: /\b(wire transfer|western union|moneygram|crypto|usdt|gift card)\b/i },
  { label: "direct prepayment before inspection", regex: /\b(send deposit|prepay direct|pay before inspection|advance payment outside)\b/i },
  { label: "moving chat outside Rabbit", regex: /\b(pay via whatsapp|whatsapp pay|telegram pay|outside rabbit|off[- ]platform)\b/i },
];

export function detectOffPlatformScamRisk(messageText: string): {
  isRisky: boolean;
  matchedTriggers: string[];
  guidance: string;
} {
  const clean = String(messageText || "").trim();
  if (!clean) {
    return { isRisky: false, matchedTriggers: [], guidance: "" };
  }
  const matchedTriggers = OFF_PLATFORM_RISK_PATTERNS.filter((p) =>
    p.regex.test(clean),
  ).map((p) => p.label);

  if (matchedTriggers.length === 0) {
    return { isRisky: false, matchedTriggers: [], guidance: "" };
  }

  return {
    isRisky: true,
    matchedTriggers,
    guidance:
      "Safety warning: Transfers sent outside Rabbit Escrow Checkout are not eligible for buyer protection or refunds. Use structured offers and Pay Agreed Price to keep funds held in escrow until handoff.",
  };
}

export function buildInitialEscrowRecord(
  amountUsd: number,
  actorName = "System Escrow",
  note = "Payment captured and held in Rabbit Escrow until buyer confirms delivery or handoff.",
  createdAt = new Date().toISOString(),
  orderIdRef = `ORD-${Date.now().toString().slice(-6)}`,
): EscrowRecord {
  const heldDate = new Date(createdAt);
  const autoReleaseAt = new Date(
    heldDate.getTime() + 7 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const handoffPin = generateSixDigitPin();
  const handoffToken = buildEscrowHandoffPayload(orderIdRef, handoffPin);

  return {
    status: "held",
    heldAmount: Number(Math.max(0, amountUsd).toFixed(2)),
    currency: "USD",
    heldAt: createdAt,
    autoReleaseAt,
    handoffPin,
    handoffToken,
    timeline: [
      {
        id: `esc-${Date.now()}-hold`,
        timestamp: createdAt,
        status: "held",
        actor: actorName,
        note,
      },
    ],
  };
}

export const SEED_CHAT_THREADS: ChatThread[] = [
  {
    _id: "thr-seed-corolla",
    listingId: "lst-car-001",
    listingName: "2022 Toyota Corolla Hybrid SE — Clean Title",
    listingSlug: "toyota-corolla-hybrid-2022",
    listingImage:
      "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=900&q=80",
    listingPrice: 26500,
    listingCurrency: "USD",
    listingFulfillmentType: "contact_seller",
    listingCategoryId: "cars",
    sellerId: "seller-motors",
    sellerName: "Kazanchis Verified Motors",
    sellerSlug: "kazanchis-verified-motors",
    buyerId: "usr-customer-1",
    buyerName: "Guest Shopper",
    buyerEmail: "guest@example.com",
    status: "open",
    unreadByBuyer: 0,
    unreadBySeller: 1,
    lastMessagePreview: "Offer $25,200 (ETB 3,326,400) · Pending",
    lastMessageAt: "2026-12-11T14:15:00.000Z",
    createdAt: "2026-12-11T14:10:00.000Z",
    messages: [
      {
        _id: "msg-seed-101",
        threadId: "thr-seed-corolla",
        senderRole: "buyer",
        senderName: "Guest Shopper",
        senderEmail: "guest@example.com",
        kind: "listing_card",
        text: "Interested in scheduling an inspection near Kazanchis.",
        sharedListing: {
          listingId: "lst-car-001",
          slug: "toyota-corolla-hybrid-2022",
          name: "2022 Toyota Corolla Hybrid SE — Clean Title",
          price: 26500,
          currency: "USD",
          image:
            "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=900&q=80",
          category: "Cars",
        },
        readByBuyer: true,
        readBySeller: true,
        createdAt: "2026-12-11T14:10:00.000Z",
      },
      {
        _id: "msg-seed-102",
        threadId: "thr-seed-corolla",
        senderRole: "buyer",
        senderName: "Guest Shopper",
        senderEmail: "guest@example.com",
        kind: "offer",
        text: "Happy to settle via Rabbit Escrow Checkout if accepted.",
        offer: {
          offerId: "ofr-seed-101",
          amountUsd: 25200,
          displayCurrency: "ETB",
          displayAmount: convertCurrencyAmount(25200, "ETB", "USD"),
          status: "pending",
          proposedBy: "buyer",
        },
        readByBuyer: true,
        readBySeller: false,
        createdAt: "2026-12-11T14:15:00.000Z",
      },
    ],
  },
  {
    _id: "thr-seed-iphone",
    listingId: "lst-phone-002",
    listingName: "Apple iPhone 15 Pro (Refurbished · Dual eSIM)",
    listingSlug: "apple-iphone-15-pro-refurbished",
    listingImage:
      "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=900&q=80",
    listingPrice: 740,
    listingCurrency: "USD",
    listingFulfillmentType: "buy_now",
    listingCategoryId: "smartphones",
    sellerId: "seller-techpulse",
    sellerName: "Bole Tech Hub",
    sellerSlug: "bole-tech-hub",
    buyerId: "usr-customer-1",
    buyerName: "Guest Shopper",
    buyerEmail: "guest@example.com",
    status: "deal_agreed",
    agreedPriceUsd: 705,
    agreedOfferId: "ofr-seed-202",
    unreadByBuyer: 1,
    unreadBySeller: 0,
    lastMessagePreview: "Accepted $705 · Ready for Escrow Checkout",
    lastMessageAt: "2026-12-11T16:40:00.000Z",
    createdAt: "2026-12-11T16:20:00.000Z",
    messages: [
      {
        _id: "msg-seed-201",
        threadId: "thr-seed-iphone",
        senderRole: "buyer",
        senderName: "Guest Shopper",
        senderEmail: "guest@example.com",
        kind: "offer",
        text: "Can you do $705 including same-day Bole delivery?",
        offer: {
          offerId: "ofr-seed-202",
          amountUsd: 705,
          displayCurrency: "USD",
          displayAmount: 705,
          status: "accepted",
          proposedBy: "buyer",
          acceptedAt: "2026-12-11T16:40:00.000Z",
        },
        readByBuyer: true,
        readBySeller: true,
        createdAt: "2026-12-11T16:20:00.000Z",
      },
      {
        _id: "msg-seed-202",
        threadId: "thr-seed-iphone",
        senderRole: "seller",
        senderName: "Bole Tech Hub",
        kind: "text",
        text: "Deal accepted! Use Pay Agreed Price below to lock your unit in escrow.",
        readByBuyer: false,
        readBySeller: true,
        createdAt: "2026-12-11T16:40:00.000Z",
      },
    ],
  },
];

export const SEED_LISTING_REPORTS: ListingReportRecord[] = [
  {
    _id: "rep-seed-001",
    listingId: "lst-car-003",
    listingName: "2021 BYD Yuan Plus EV — Addis Customs Cleared",
    sellerId: "seller-motors",
    sellerName: "Kazanchis Verified Motors",
    reporterEmail: "shopper.alert@example.com",
    reporterName: "Dawit Abebe",
    category: "misleading_price",
    details:
      "Confirm whether listed price covers full duty-paid title or port clearance fee.",
    status: "open",
    createdAt: "2026-12-11T12:10:00.000Z",
  },
];
