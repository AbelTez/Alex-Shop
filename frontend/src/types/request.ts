/**
 * Reverse marketplace: buyers post what they want, sellers bid with quotes.
 *
 * This inverts the normal listing flow — demand is published instead of supply
 * — so it has its own records rather than reusing `Listing`. The join back to
 * the managed flows happens when a buyer accepts a quote, which produces a
 * payable checkout exactly like an accepted chat offer does.
 */

export type BuyerRequestStatus = "open" | "awarded" | "closed" | "expired";

export type SellerQuoteStatus = "pending" | "accepted" | "declined" | "paid";

export interface SellerQuote {
  _id: string;
  requestId: string;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  /** Quotes always settle in USD so bids are comparable across sellers. */
  priceUsd: number;
  leadTimeDays: number;
  message: string;
  status: SellerQuoteStatus;
  createdAt: string;
  /** Set once the accepted quote has been paid into escrow. */
  orderId?: string;
  paidAt?: string;
}

export interface BuyerRequest {
  _id: string;
  buyerEmail: string;
  buyerName: string;
  title: string;
  description: string;
  /** Drives which attribute fields the request form and feed render. */
  categoryId: string;
  attributes: Record<string, unknown>;
  budgetMinUsd: number;
  budgetMaxUsd: number;
  /** Location id from `MARKETPLACE_LOCATIONS`. */
  location: string;
  status: BuyerRequestStatus;
  createdAt: string;
  expiresAt: string;
  awardedQuoteId?: string;
}

/** A request plus its bids, as the feed and detail views consume it. */
export interface BuyerRequestWithQuotes extends BuyerRequest {
  quotes: SellerQuote[];
}

export interface QuoteSpread {
  count: number;
  lowestUsd: number | null;
  highestUsd: number | null;
  medianUsd: number | null;
  acceptedQuote: SellerQuote | null;
  /** True once a quote has been paid, which closes the request to further bids. */
  isPaid: boolean;
}

export function isRequestAwardable(status: BuyerRequestStatus): boolean {
  return status === "open";
}
