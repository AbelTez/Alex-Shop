import { getCategoryById, getDescendantCategoryIds } from "../data/taxonomy.ts";
import {
  isBookingListing,
  isBuyNowListing,
  isContactSellerListing,
  type FulfillmentType,
  type Listing,
  type ListingImage,
  type ListingVariant,
} from "../types/listing.ts";

/**
 * Pure helper utilities for deriving display, pricing, gallery, taxonomy, and
 * stock metadata uniformly across `buy_now`, `contact_seller`, and `booking` listings.
 */

export const COLLECTION_SLUGS = {
  ALL: "all",
  WOMEN: "women",
  MEN: "men",
  TOP_WEAR: "top-wear",
  BOTTOM_WEAR: "bottom-wear",
  ACCESSORIES: "accessories",
  SMARTPHONES: "smartphones",
  CARS: "cars",
  PLUMBING: "plumbing",
} as const;

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";

/** Safely returns variants for `buy_now` listings (empty array otherwise). */
export function getVariants(
  listing: Listing | null | undefined,
): ListingVariant[] {
  if (!listing || !isBuyNowListing(listing)) return [];
  return Array.isArray(listing.variants) ? listing.variants : [];
}

/** Picks the first in-stock variant (or first variant) on a `buy_now` listing. */
export function getDefaultVariant(
  listing: Listing | null | undefined,
): ListingVariant | null {
  const variants = getVariants(listing);
  if (variants.length === 0) return null;
  return variants.find((variant) => variant.stock > 0) || variants[0];
}

/** Finds a variant matching both color and size case-insensitively. */
export function findVariant(
  listing: Listing | null | undefined,
  color: string,
  size: string,
): ListingVariant | null {
  const variants = getVariants(listing);
  if (!color || !size) return null;
  return (
    variants.find(
      (variant) =>
        variant.color.toLowerCase() === color.toLowerCase() &&
        variant.size.toLowerCase() === size.toLowerCase(),
    ) || null
  );
}

export interface ColorOptionSummary {
  color: string;
  colorHex: string;
  inStock: boolean;
}

/** Deduplicates colors across variants and reports whether any size in each color has stock. */
export function getListingColors(
  listing: Listing | null | undefined,
): ColorOptionSummary[] {
  const variants = getVariants(listing);
  const byColor = new Map<string, ColorOptionSummary>();

  for (const variant of variants) {
    const existing = byColor.get(variant.color);
    if (!existing) {
      byColor.set(variant.color, {
        color: variant.color,
        colorHex: variant.colorHex || variant.color.toLowerCase(),
        inStock: variant.stock > 0,
      });
    } else if (variant.stock > 0) {
      existing.inStock = true;
    }
  }

  return Array.from(byColor.values());
}

export interface SizeOptionSummary {
  size: string;
  stock: number;
  inStock: boolean;
}

/** Returns unique sizes across variants, optionally scoped to a selected color. */
export function getListingSizes(
  listing: Listing | null | undefined,
  selectedColor = "",
): SizeOptionSummary[] {
  const variants = getVariants(listing);
  const bySize = new Map<string, SizeOptionSummary>();

  for (const variant of variants) {
    const matchesColor =
      !selectedColor ||
      variant.color.toLowerCase() === selectedColor.toLowerCase();

    const availableStock = matchesColor ? variant.stock : 0;
    const existing = bySize.get(variant.size);

    if (!existing) {
      bySize.set(variant.size, {
        size: variant.size,
        stock: availableStock,
        inStock: availableStock > 0,
      });
    } else if (matchesColor) {
      existing.stock += availableStock;
      existing.inStock = existing.stock > 0;
    }
  }

  return Array.from(bySize.values());
}

/** Resolves display gallery images across all `fulfillmentType`s. */
export function getListingDisplayImages(
  listing: Listing | null | undefined,
  preferredColor = "",
): ListingImage[] {
  if (!listing) {
    return [{ url: FALLBACK_IMAGE, altText: "Listing image" }];
  }

  if (isBuyNowListing(listing)) {
    const variants = getVariants(listing);
    if (preferredColor) {
      const colorVariant = variants.find(
        (variant) =>
          variant.color.toLowerCase() === preferredColor.toLowerCase() &&
          Array.isArray(variant.images) &&
          variant.images.length > 0,
      );
      if (colorVariant) return colorVariant.images;
    }

    const defaultVariant = getDefaultVariant(listing);
    if (defaultVariant?.images?.length) {
      return defaultVariant.images;
    }
  }

  if (isBookingListing(listing) && listing.portfolioImages?.length) {
    return listing.portfolioImages;
  }

  if (Array.isArray(listing.images) && listing.images.length > 0) {
    return listing.images;
  }

  return [
    {
      url: FALLBACK_IMAGE,
      altText: listing.name || "Listing image",
    },
  ];
}

export interface PriceRangeResult {
  price: number;
  originalPrice: number | null;
  minPrice: number;
  maxPrice: number;
  hasPriceRange: boolean;
  discountPercent: number;
}

/** Computes pricing summary uniformly across buy-now variants, classifieds, and bookings. */
export function getListingPriceRange(
  listing: Listing | null | undefined,
  activeVariant: ListingVariant | null = null,
): PriceRangeResult {
  if (!listing) {
    return {
      price: 0,
      originalPrice: null,
      minPrice: 0,
      maxPrice: 0,
      hasPriceRange: false,
      discountPercent: 0,
    };
  }

  if (activeVariant) {
    const original = activeVariant.originalPrice || null;
    const discountPercent =
      original && original > activeVariant.price
        ? Math.round(((original - activeVariant.price) / original) * 100)
        : 0;

    return {
      price: activeVariant.price,
      originalPrice: original,
      minPrice: activeVariant.price,
      maxPrice: activeVariant.price,
      hasPriceRange: false,
      discountPercent,
    };
  }

  if (isBuyNowListing(listing)) {
    const variants = getVariants(listing);
    if (variants.length > 0) {
      const prices = variants.map((variant) => variant.price);
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      const leadVariant = getDefaultVariant(listing) || variants[0];
      const originalPrice = leadVariant.originalPrice || null;
      const discountPercent =
        originalPrice && originalPrice > leadVariant.price
          ? Math.round(((originalPrice - leadVariant.price) / originalPrice) * 100)
          : 0;

      return {
        price: leadVariant.price,
        originalPrice,
        minPrice,
        maxPrice,
        hasPriceRange: minPrice !== maxPrice,
        discountPercent,
      };
    }
  }

  const singlePrice = Number(
    isContactSellerListing(listing) || isBookingListing(listing) ? listing.price : 0,
  );
  const originalPrice =
    isContactSellerListing(listing) || isBookingListing(listing)
      ? (listing.originalPrice ?? null)
      : null;
  const discountPercent =
    originalPrice && originalPrice > singlePrice
      ? Math.round(((originalPrice - singlePrice) / originalPrice) * 100)
      : 0;

  return {
    price: singlePrice,
    originalPrice,
    minPrice: singlePrice,
    maxPrice: singlePrice,
    hasPriceRange: false,
    discountPercent,
  };
}

/** Sums remaining stock for `buy_now` listings or availability slots for other flows. */
export function getListingTotalStock(
  listing: Listing | null | undefined,
  color = "",
): number {
  if (!listing) return 0;
  if (!isBuyNowListing(listing)) {
    if (listing.status === "sold") return 0;
    if (isBookingListing(listing)) {
      return listing.availabilitySlots?.length || 1;
    }
    return 1;
  }

  return getVariants(listing).reduce((sum, variant) => {
    if (color && variant.color.toLowerCase() !== color.toLowerCase()) {
      return sum;
    }
    return sum + Math.max(0, Number(variant.stock) || 0);
  }, 0);
}

/** True only when a listing supports managed cart checkout and has available inventory. */
export function canAddToCart(listing: Listing | null | undefined): boolean {
  return Boolean(listing && isBuyNowListing(listing) && getListingTotalStock(listing) > 0);
}

/** Returns gender/department across top-level compatibility fields or `attributes.gender`. */
export function getListingGender(listing: Listing | null | undefined): string {
  if (!listing) return "";
  if (isBuyNowListing(listing) && listing.gender) return listing.gender;
  const attrGender = listing.attributes?.gender;
  return typeof attrGender === "string" ? attrGender : "";
}

/** Returns material across top-level compatibility fields or `attributes.material`. */
export function getListingMaterial(listing: Listing | null | undefined): string {
  if (!listing) return "";
  if (isBuyNowListing(listing) && listing.material) return listing.material;
  const attrMaterial = listing.attributes?.material;
  return typeof attrMaterial === "string" ? attrMaterial : "";
}

/**
 * Shared gender matching rule used by both collection routes and facet filters.
 * Treats "Unisex" listings as matching both "Men" and "Women" filters.
 */
export function matchesGender(
  listingGender: string | null | undefined,
  targetGender: string | null | undefined,
): boolean {
  const normalizedListing = String(listingGender || "").trim().toLowerCase();
  const normalizedTarget = String(targetGender || "").trim().toLowerCase();
  if (!normalizedTarget) return true;
  if (!normalizedListing) return false;
  if (normalizedListing === normalizedTarget) return true;
  return (
    normalizedListing === "unisex" &&
    (normalizedTarget === "men" || normalizedTarget === "women")
  );
}

/**
 * Matches a listing against a collection/category route slug (`/collections/:collection`).
 * Supports legacy department slugs (`all`, `women`, `men`) AND parent/child taxonomy nodes.
 */
export function matchesCollectionSlug(
  listing: Listing | null | undefined,
  collectionSlug = "all",
): boolean {
  if (!listing) return false;
  const normalized = String(collectionSlug || "all").trim().toLowerCase();

  if (normalized === COLLECTION_SLUGS.ALL) return true;
  if (normalized === COLLECTION_SLUGS.WOMEN) {
    return matchesGender(getListingGender(listing), "Women");
  }
  if (normalized === COLLECTION_SLUGS.MEN) {
    return matchesGender(getListingGender(listing), "Men");
  }

  const listingCategoryNode = getCategoryById(listing.categoryId || listing.category);
  const targetCategoryNode = getCategoryById(normalized);

  if (targetCategoryNode) {
    const descendantIds = getDescendantCategoryIds(targetCategoryNode.id);
    if (listingCategoryNode) {
      return descendantIds.includes(listingCategoryNode.id);
    }
    return (
      descendantIds.includes(String(listing.categoryId || "").toLowerCase()) ||
      String(listing.category || "").trim().toLowerCase() === targetCategoryNode.name.toLowerCase()
    );
  }

  const category = String(listing.category || "").trim().toLowerCase();
  return Boolean(category) && category.replace(/\s+/g, "-") === normalized;
}

export interface StockStatusInfo {
  status: "out" | "low" | "in";
  label: string;
  toneClass: string;
}

/** Classifies inventory count into a UI-ready stock badge tier. */
export function getStockStatus(stock: number): StockStatusInfo {
  const count = Math.max(0, Number(stock) || 0);
  if (count === 0) {
    return {
      status: "out",
      label: "Out of stock",
      toneClass: "text-red-600 bg-red-50 border-red-200",
    };
  }
  if (count <= 5) {
    return {
      status: "low",
      label: `Low stock — only ${count} left`,
      toneClass: "text-amber-700 bg-amber-50 border-amber-200",
    };
  }
  return {
    status: "in",
    label: `In stock (${count} available)`,
    toneClass: "text-emerald-700 bg-emerald-50 border-emerald-200",
  };
}

export interface FulfillmentBadgeMeta {
  label: string;
  shortLabel: string;
  primaryCtaLabel: string;
  toneClass: string;
}

const FULFILLMENT_META_MAP: Record<FulfillmentType, FulfillmentBadgeMeta> = {
  buy_now: {
    label: "Buy Now · Cart Checkout",
    shortLabel: "Buy Now",
    primaryCtaLabel: "Add to Cart",
    toneClass: "bg-slate-900 text-white",
  },
  contact_seller: {
    label: "Direct Deal · Negotiable",
    shortLabel: "Contact Seller",
    primaryCtaLabel: "Contact Seller",
    toneClass: "bg-emerald-700 text-white",
  },
  booking: {
    label: "Bookable Service",
    shortLabel: "Book Service",
    primaryCtaLabel: "Book Appointment",
    toneClass: "bg-blue-700 text-white",
  },
};

/** Returns uniform display copy and styling tokens for a listing's `fulfillmentType`. */
export function getFulfillmentMeta(fulfillmentType: FulfillmentType): FulfillmentBadgeMeta {
  return FULFILLMENT_META_MAP[fulfillmentType];
}

/** Ranks related listings sharing the same category or gender/fulfillment flow. */
export function getRelatedListingsFromList(
  listings: Listing[],
  targetListing: Listing | null | undefined,
  limit = 4,
): Listing[] {
  if (!Array.isArray(listings) || !targetListing) return [];
  const targetGender = getListingGender(targetListing);

  return listings
    .filter((item) => item._id !== targetListing._id)
    .sort((a, b) => {
      const aScore =
        (a.category === targetListing.category ? 3 : 0) +
        (targetGender && getListingGender(a) === targetGender ? 2 : 0) +
        (a.fulfillmentType === targetListing.fulfillmentType ? 1 : 0);
      const bScore =
        (b.category === targetListing.category ? 3 : 0) +
        (targetGender && getListingGender(b) === targetGender ? 2 : 0) +
        (b.fulfillmentType === targetListing.fulfillmentType ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}

/** Selects complementary apparel pieces ("Complete the Look") compatible with target gender. */
export function getComplementaryListings(
  listings: Listing[],
  targetListing: Listing | null | undefined,
  limit = 3,
): Listing[] {
  if (!Array.isArray(listings) || !targetListing || !isBuyNowListing(targetListing)) {
    return [];
  }
  const targetCat = String(targetListing.category || "").toLowerCase();
  if (!["top wear", "bottom wear", "accessories"].includes(targetCat)) {
    return [];
  }

  const desiredCategories =
    targetCat === "top wear"
      ? ["bottom wear", "accessories"]
      : targetCat === "bottom wear"
        ? ["top wear", "accessories"]
        : ["top wear", "bottom wear"];

  const targetGender = getListingGender(targetListing);
  const candidates = listings.filter((item) => {
    const itemGender = getListingGender(item);
    return (
      item._id !== targetListing._id &&
      desiredCategories.includes(String(item.category || "").toLowerCase()) &&
      (matchesGender(itemGender, targetGender) ||
        targetGender.toLowerCase() === "unisex" ||
        itemGender.toLowerCase() === "unisex")
    );
  });

  const picked: Listing[] = [];
  const usedIds = new Set<string>();

  for (const cat of desiredCategories) {
    const match = candidates.find(
      (item) =>
        String(item.category || "").toLowerCase() === cat &&
        !usedIds.has(item._id),
    );
    if (match) {
      picked.push(match);
      usedIds.add(match._id);
    }
  }

  for (const item of candidates) {
    if (picked.length >= limit) break;
    if (!usedIds.has(item._id)) {
      picked.push(item);
      usedIds.add(item._id);
    }
  }

  return picked.slice(0, limit);
}

// Backward-compatible aliases so existing callers seamlessly resolve while migrating to listing terminology.
export const getProductColors = getListingColors;
export const getProductSizes = getListingSizes;
export const getProductDisplayImages = getListingDisplayImages;
export const getProductPriceRange = getListingPriceRange;
export const getProductTotalStock = getListingTotalStock;
export const getRelatedProductsFromList = getRelatedListingsFromList;
export const getComplementaryProducts = getComplementaryListings;
