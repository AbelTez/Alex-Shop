/**
 * Core Marketplace Domain Types
 * Evolves single-vertical clothing products into a three-sided marketplace
 * supporting cart-checkout goods (`buy_now`), negotiable classifieds
 * (`contact_seller`), and bookable services (`booking`).
 */

import type { ListingBoostSummary, ModerationStatus } from "./monetization.ts";

export type FulfillmentType = "buy_now" | "contact_seller" | "booking";

export type ListingStatus = "published" | "draft" | "paused" | "sold";

export type CurrencyCode = "USD" | "ETB";

export type AttributeValue = string | number | boolean | string[];

export interface ListingImage {
  url: string;
  altText?: string;
}

export interface ListingLocation {
  country: string;
  city: string;
  subCity?: string;
  area?: string;
}

export interface ListingSellerSummary {
  id: string;
  name: string;
  storeName: string;
  slug?: string;
  city?: string;
  verified?: boolean;
  rating?: number;
  responseTime?: string;
  phone?: string;
}

export interface ListingVariant {
  sku: string;
  color: string;
  colorHex?: string;
  size: string;
  price: number;
  originalPrice?: number | null;
  stock: number;
  images: ListingImage[];
  attributes?: Record<string, AttributeValue>;
}

export interface BaseListing {
  _id: string;
  slug: string;
  name: string;
  description: string;
  brand?: string;
  categoryId: string;
  /** Human-readable leaf category label preserved for backward compatibility. */
  category: string;
  fulfillmentType: FulfillmentType;
  status: ListingStatus;
  moderationStatus?: ModerationStatus;
  moderationReason?: string;
  moderatedAt?: string;
  activeBoost?: ListingBoostSummary;
  sellerId: string;
  seller?: ListingSellerSummary;
  location?: ListingLocation;
  currency?: CurrencyCode;
  images?: ListingImage[];
  attributes: Record<string, AttributeValue>;
  rating: number;
  numReviews: number;
  popularityScore: number;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  tags: string[];
  createdAt: string;
}

export interface BuyNowListing extends BaseListing {
  fulfillmentType: "buy_now";
  variants: ListingVariant[];
  condition?: "New" | "Refurbished";
  /** Phase 0 apparel compatibility fields kept in sync with `attributes`. */
  gender?: string;
  material?: string;
  fit?: string;
  careInstructions?: string[];
  modelInfo?: string;
}

export interface ContactSellerListing extends BaseListing {
  fulfillmentType: "contact_seller";
  price: number;
  originalPrice?: number | null;
  isNegotiable: boolean;
  priceDisplayMode?: "fixed" | "negotiable" | "contact_for_price";
  condition: "Brand New" | "Like New" | "Good" | "Fair";
  contactPhone?: string;
  preferredContactMethod?: "chat" | "phone" | "both";
}

export interface BookingListing extends BaseListing {
  fulfillmentType: "booking";
  price: number;
  originalPrice?: number | null;
  pricingModel: "hourly" | "fixed" | "quote";
  serviceArea: string[];
  availabilitySlots?: string[];
  durationMinutes?: number;
  portfolioImages?: ListingImage[];
}

export type Listing = BuyNowListing | ContactSellerListing | BookingListing;

export type CrossFlowBundleKind = "buy_and_book" | "inspection";

export interface ServiceBookingCartMeta {
  serviceListingId: string;
  slot: string;
  serviceArea: string;
  linkedListingId?: string;
  linkedListingName?: string;
  bundleKind: CrossFlowBundleKind;
  bundleDiscountPercent?: number;
}

/** Transitional aliases while existing storefront UI migrates from Product -> Listing terminology. */
export type Product = Listing;
export type ProductVariant = ListingVariant;

export function isBuyNowListing(listing: Listing): listing is BuyNowListing {
  return listing.fulfillmentType === "buy_now";
}

export function isContactSellerListing(
  listing: Listing,
): listing is ContactSellerListing {
  return listing.fulfillmentType === "contact_seller";
}

export function isBookingListing(listing: Listing): listing is BookingListing {
  return listing.fulfillmentType === "booking";
}
