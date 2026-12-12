import type { CurrencyCode, FulfillmentType } from "./listing.ts";

export type ChatParticipantRole = "buyer" | "seller" | "system";

export type OfferBubbleStatus =
  | "pending"
  | "accepted"
  | "countered"
  | "declined"
  | "paid";

export type ChatMessageKind =
  | "text"
  | "offer"
  | "listing_card"
  | "image"
  | "system_notice";

export interface StructuredOfferBubble {
  offerId: string;
  amountUsd: number;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  status: OfferBubbleStatus;
  proposedBy: "buyer" | "seller";
  parentOfferId?: string;
  acceptedAt?: string;
  counteredAmountUsd?: number;
  orderId?: string;
}

export interface ChatAttachment {
  url: string;
  caption?: string;
  kind: "image";
}

export interface SharedListingCardRef {
  listingId: string;
  slug: string;
  name: string;
  price: number;
  currency: CurrencyCode;
  image: string;
  category: string;
}

export interface ChatMessage {
  _id: string;
  threadId: string;
  senderRole: ChatParticipantRole;
  senderName: string;
  senderEmail?: string;
  kind: ChatMessageKind;
  text?: string;
  attachments?: ChatAttachment[];
  sharedListing?: SharedListingCardRef;
  offer?: StructuredOfferBubble;
  readByBuyer: boolean;
  readBySeller: boolean;
  scamFlagged?: boolean;
  createdAt: string;
}

export interface ChatThread {
  _id: string;
  listingId: string;
  listingName: string;
  listingSlug: string;
  listingImage: string;
  listingPrice: number;
  listingCurrency: CurrencyCode;
  listingFulfillmentType: FulfillmentType;
  listingCategoryId: string;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  status: "open" | "deal_agreed" | "paid" | "closed";
  agreedPriceUsd?: number;
  agreedOfferId?: string;
  linkedOrderId?: string;
  unreadByBuyer: number;
  unreadBySeller: number;
  lastMessagePreview: string;
  lastMessageAt: string;
  createdAt: string;
  messages: ChatMessage[];
}

export type EscrowStatus = "held" | "released" | "disputed" | "refunded";

export interface EscrowEvent {
  id: string;
  timestamp: string;
  status: EscrowStatus;
  actor: string;
  note: string;
}

export interface EscrowRecord {
  status: EscrowStatus;
  heldAmount: number;
  currency: CurrencyCode;
  heldAt: string;
  autoReleaseAt: string;
  handoffPin?: string;
  handoffToken?: string;
  handoffVerifiedAt?: string;
  handoffVerifiedBy?: string;
  disputeReason?: string;
  releasedAt?: string;
  refundedAt?: string;
  timeline: EscrowEvent[];
}

export type ListingReportCategory =
  | "counterfeit"
  | "scam_prepayment"
  | "misleading_price"
  | "prohibited_item"
  | "other";

export type ListingReportStatus = "open" | "dismissed" | "action_taken";

export interface ListingReportRecord {
  _id: string;
  listingId: string;
  listingName: string;
  sellerId: string;
  sellerName: string;
  reporterEmail: string;
  reporterName: string;
  category: ListingReportCategory;
  details: string;
  status: ListingReportStatus;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}
