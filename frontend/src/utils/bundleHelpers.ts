import { getCategoryBreadcrumbs } from "../data/taxonomy.ts";
import {
  isBookingListing,
  type BookingListing,
  type CrossFlowBundleKind,
  type Listing,
} from "../types/listing.ts";
import type { CartItem } from "./cartHelpers.ts";

export interface BundleOffering {
  bundleId: string;
  bundleKind: CrossFlowBundleKind;
  title: string;
  subtitle: string;
  badgeLabel: string;
  serviceListing: BookingListing;
  discountPercent: number;
  originalServicePriceUsd: number;
  bundledServicePriceUsd: number;
  savingsUsd: number;
}

interface BundlePairingRule {
  bundleId: string;
  bundleKind: CrossFlowBundleKind;
  matchPrimaryFlow: Listing["fulfillmentType"];
  matchCategories: readonly string[];
  serviceListingId: string;
  discountPercent: number;
  title: string;
  subtitle: string;
  badgeLabel: string;
}

const BUNDLE_PAIRING_RULES: readonly BundlePairingRule[] = [
  {
    bundleId: "bundle-vehicle-inspection",
    bundleKind: "inspection",
    matchPrimaryFlow: "contact_seller",
    matchCategories: ["vehicles", "cars", "motorcycles"],
    serviceListingId: "lst-inspect-001",
    discountPercent: 15,
    title: "Pair Certified Pre-Purchase Inspection",
    subtitle:
      "Dispatch an independent mechanic to inspect OBD-II faults, frame, and battery health before releasing Escrow.",
    badgeLabel: "Certified Inspection Bundle",
  },
  {
    bundleId: "bundle-electronics-setup",
    bundleKind: "buy_and_book",
    matchPrimaryFlow: "buy_now",
    matchCategories: ["electronics", "smartphones", "laptops"],
    serviceListingId: "lst-setup-001",
    discountPercent: 20,
    title: "Buy + Book Certified On-Site Setup",
    subtitle:
      "Add a verified Addis technician slot for screen protection, data transfer & charging inspection with zero extra shipping fee.",
    badgeLabel: "Buy + Book Add-On",
  },
];

/**
 * Resolves table-driven cross-flow service/inspection bundles compatible with
 * the primary listing's fulfillment flow and taxonomy ancestry.
 */
export function resolveCrossFlowBundles(
  primaryListing: Listing | null | undefined,
  catalog: readonly Listing[] = [],
): BundleOffering[] {
  if (!primaryListing) return [];

  const breadcrumbs = getCategoryBreadcrumbs(
    primaryListing.categoryId || primaryListing.category,
  );
  const categoryIds = new Set([
    primaryListing.categoryId,
    primaryListing.category?.toLowerCase(),
    ...breadcrumbs.map((node) => node.id),
  ]);

  const offerings: BundleOffering[] = [];
  for (const rule of BUNDLE_PAIRING_RULES) {
    if (rule.matchPrimaryFlow !== primaryListing.fulfillmentType) continue;
    const matchesCat = rule.matchCategories.some((cat) => categoryIds.has(cat));
    if (!matchesCat) continue;

    const candidate = catalog.find(
      (item) =>
        item._id === rule.serviceListingId &&
        item.status === "published" &&
        isBookingListing(item),
    );
    if (!candidate || !isBookingListing(candidate)) continue;

    const originalServicePriceUsd = Number(candidate.price) || 0;
    const bundledServicePriceUsd = Number(
      (originalServicePriceUsd * (1 - rule.discountPercent / 100)).toFixed(2),
    );
    const savingsUsd = Number(
      (originalServicePriceUsd - bundledServicePriceUsd).toFixed(2),
    );

    offerings.push({
      bundleId: rule.bundleId,
      bundleKind: rule.bundleKind,
      title: rule.title,
      subtitle: rule.subtitle,
      badgeLabel: rule.badgeLabel,
      serviceListing: candidate,
      discountPercent: rule.discountPercent,
      originalServicePriceUsd,
      bundledServicePriceUsd,
      savingsUsd,
    });
  }

  return offerings;
}

/**
 * Builds a cart-ready `service_booking` item representing a scheduled installation
 * or inspection paired with a goods or classifieds listing.
 */
export function buildBundledServiceCartItem({
  primaryListing,
  offering,
  slot,
  serviceArea,
}: {
  primaryListing: Pick<Listing, "_id" | "name">;
  offering: BundleOffering;
  slot: string;
  serviceArea: string;
}): CartItem {
  const { serviceListing } = offering;
  const fallbackSlot =
    slot ||
    serviceListing.availabilitySlots?.[0] ||
    "Tomorrow · 09:00 AM";
  const fallbackArea =
    serviceArea ||
    serviceListing.serviceArea?.[0] ||
    serviceListing.location?.subCity ||
    "Bole";

  return {
    sku: `BND-${serviceListing._id}-${primaryListing._id}`.toUpperCase(),
    productId: serviceListing._id,
    slug: serviceListing.slug || serviceListing._id,
    name: `${serviceListing.name} (${offering.badgeLabel})`,
    brand: serviceListing.brand || "Verified Service Partner",
    sellerId: serviceListing.sellerId,
    sellerName: serviceListing.seller?.storeName || "Verified Service Partner",
    sellerSlug: serviceListing.seller?.slug,
    categoryId: serviceListing.categoryId,
    color: fallbackArea,
    size: fallbackSlot,
    price: offering.bundledServicePriceUsd,
    originalPrice: offering.originalServicePriceUsd,
    maxStock: 1,
    image: serviceListing.images?.[0]?.url || "",
    quantity: 1,
    isUnavailable: false,
    unavailableReason: "",
    itemType: "service_booking",
    serviceBooking: {
      serviceListingId: serviceListing._id,
      slot: fallbackSlot,
      serviceArea: fallbackArea,
      linkedListingId: primaryListing._id,
      linkedListingName: primaryListing.name,
      bundleKind: offering.bundleKind,
      bundleDiscountPercent: offering.discountPercent,
    },
  };
}

/** Computes transparent bundle pricing comparing standalone vs paired pricing. */
export function calculateBundleQuoteTotals({
  primaryPriceUsd,
  offering,
}: {
  primaryPriceUsd: number;
  offering: BundleOffering;
}): { originalTotalUsd: number; bundledTotalUsd: number; savingsUsd: number } {
  const safePrimary = Math.max(0, Number(primaryPriceUsd) || 0);
  const originalTotalUsd = Number(
    (safePrimary + offering.originalServicePriceUsd).toFixed(2),
  );
  const bundledTotalUsd = Number(
    (safePrimary + offering.bundledServicePriceUsd).toFixed(2),
  );
  const savingsUsd = Number((originalTotalUsd - bundledTotalUsd).toFixed(2));
  return { originalTotalUsd, bundledTotalUsd, savingsUsd };
}
