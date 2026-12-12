import { getAttributesForCategory } from "../data/attributeRegistry.ts";
import { getLocationOption } from "../data/locations.ts";
import { getCategoryById } from "../data/taxonomy.ts";
import type { Listing } from "../types/listing.ts";
import {
  filterListingsByCollectionAndQuery,
  parseCatalogFilterParams,
} from "./catalogFilterHelpers.ts";
import { getListingPriceRange } from "./listingHelpers.ts";

export interface SavedSearchAlert {
  id: string;
  label: string;
  collection: string;
  searchKey: string;
  path: string;
  maxPrice?: number;
  baselineListingIds: string[];
  baselinePrices?: Record<string, number>;
  createdAt: string;
  lastCheckedAt: string;
}

export interface SavedSearchEvaluation {
  alertId: string;
  matchedListings: Listing[];
  matchedCount: number;
  newMatchListings: Listing[];
  priceDropListings: Listing[];
  unreadCount: number;
}

/** Canonicalizes a collection filter query by stripping pagination/transient keys. */
export function canonicalizeSearchKey(
  rawSearchKey = "",
  effectiveLocation = "",
): string {
  const sp = new URLSearchParams(rawSearchKey);
  sp.delete("page");
  if (
    !sp.has("location") &&
    effectiveLocation &&
    effectiveLocation !== "all"
  ) {
    sp.set("location", effectiveLocation);
  }
  const sorted = new URLSearchParams(
    Array.from(sp.entries()).sort(([a], [b]) => a.localeCompare(b)),
  );
  return sorted.toString();
}

/** Builds a clean human-readable summary label from collection slug + filter query. */
export function buildSavedSearchLabel({
  collection = "all",
  searchKey = "",
}: {
  collection?: string;
  searchKey?: string;
}): string {
  const sp = new URLSearchParams(searchKey);
  const parts: string[] = [];

  const category = sp.get("category") || (collection !== "all" ? collection : "");
  const catNode = category ? getCategoryById(category) : null;
  parts.push(catNode ? catNode.name : "All Listings");

  const search = (sp.get("search") || "").trim();
  if (search) parts.push(`"${search}"`);

  const brand = sp.get("brand");
  if (brand) parts.push(brand);

  const loc = sp.get("location");
  if (loc && loc !== "all") {
    parts.push(getLocationOption(loc).label);
  }

  const minPrice = sp.get("minPrice");
  const maxPrice = sp.get("maxPrice");
  if (minPrice && maxPrice) {
    parts.push(`$${minPrice}–$${maxPrice}`);
  } else if (maxPrice) {
    parts.push(`Under $${maxPrice}`);
  } else if (minPrice) {
    parts.push(`$${minPrice}+`);
  }

  const schemaFields = category ? getAttributesForCategory(category) : [];
  for (const [k, v] of sp.entries()) {
    if (!k.startsWith("attr_") || !v) continue;
    const key = k.slice(5);
    const meta = schemaFields.find((f) => f.key === key);
    const label = meta?.label || key;
    const formatted =
      meta?.type === "boolean"
        ? v === "true"
          ? "Yes"
          : "No"
        : meta?.unit
          ? `${v}${meta.unit}`
          : v;
    parts.push(`${label}: ${formatted}`);
  }

  return parts.join(" · ");
}

/** Builds baseline price map (`listingId -> current min price USD`) for drop detection. */
export function buildBaselinePriceMap(
  listings: readonly Listing[],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of listings) {
    map[item._id] = getListingPriceRange(item).price;
  }
  return map;
}

/**
 * Evaluates a saved filter watchlist against the live published catalog, detecting:
 * 1) newly published matching listings absent from `baselineListingIds`, and
 * 2) price drops (lowered price vs baseline OR newly discounted below threshold).
 */
export function evaluateSavedSearchAlert(
  alert: SavedSearchAlert,
  publishedListings: readonly Listing[],
): SavedSearchEvaluation {
  const filters = parseCatalogFilterParams(alert.searchKey);
  const matchedListings = filterListingsByCollectionAndQuery(
    publishedListings,
    alert.collection,
    filters,
  );

  const baselineSet = new Set(alert.baselineListingIds || []);
  const baselinePrices = alert.baselinePrices || {};

  const newMatchListings = matchedListings.filter(
    (item) => !baselineSet.has(item._id),
  );

  const priceDropListings = matchedListings.filter((item) => {
    const { price } = getListingPriceRange(item);
    const prevPrice = baselinePrices[item._id];
    return typeof prevPrice === "number" && Number.isFinite(prevPrice) && price < prevPrice;
  });

  const uniqueAlertIds = new Set([
    ...newMatchListings.map((item) => item._id),
    ...priceDropListings.map((item) => item._id),
  ]);

  return {
    alertId: alert.id,
    matchedListings,
    matchedCount: matchedListings.length,
    newMatchListings,
    priceDropListings,
    unreadCount: uniqueAlertIds.size,
  };
}
