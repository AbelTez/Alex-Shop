import { matchesListingLocation } from "../data/locations.ts";
import { isBookingListing, type Listing } from "../types/listing.ts";
import {
  getListingColors,
  getListingGender,
  getListingMaterial,
  getListingPriceRange,
  getListingSizes,
  matchesCollectionSlug,
  matchesGender,
} from "./listingHelpers.ts";

export interface CatalogFilterParams {
  category: string;
  fulfillmentType: string;
  location: string;
  gender: string;
  color: string;
  size: string;
  material: string;
  brand: string;
  minPrice: number;
  maxPrice: number;
  searchNormalized: string;
  attributeFilters: Record<string, string>;
}

/** Multi-value case-insensitive filter comparator shared across catalog queries and watchlists. */
export function matchesMultiFilter(
  value: unknown,
  filterParam: string | string[],
  matcher?: (candidate: string, entry: string) => boolean,
): boolean {
  if (!filterParam) return true;
  const accepted = Array.isArray(filterParam)
    ? filterParam
    : String(filterParam)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
  if (accepted.length === 0) return true;

  const valueArray = Array.isArray(value)
    ? value.map(String)
    : [String(value ?? "")];
  return accepted.some((entry) =>
    valueArray.some((val) =>
      matcher
        ? matcher(val, entry)
        : entry.toLowerCase() === val.toLowerCase(),
    ),
  );
}

/** Parses serialized collection URL query string cleanly into `CatalogFilterParams`. */
export function parseCatalogFilterParams(
  searchKey = "",
  defaultLocation = "",
): CatalogFilterParams {
  const sp = new URLSearchParams(searchKey);
  const attributeFilters: Record<string, string> = {};
  for (const [key, val] of sp.entries()) {
    if (key.startsWith("attr_") && val) {
      attributeFilters[key.slice(5)] = val;
    }
  }

  const rawMax = sp.get("maxPrice");
  const rawLocation = sp.get("location");
  const resolvedLocation =
    rawLocation !== null ? rawLocation : defaultLocation || "";

  return {
    category: sp.get("category") || "",
    fulfillmentType: sp.get("fulfillmentType") || "",
    location:
      resolvedLocation && resolvedLocation !== "all" ? resolvedLocation : "",
    gender: sp.get("gender") || "",
    color: sp.get("color") || "",
    size: sp.get("size") || "",
    material: sp.get("material") || "",
    brand: sp.get("brand") || "",
    minPrice: sp.get("minPrice") ? Number(sp.get("minPrice")) : 0,
    maxPrice:
      rawMax !== null && rawMax !== ""
        ? Number(rawMax)
        : Number.POSITIVE_INFINITY,
    searchNormalized: (sp.get("search") || "").trim().toLowerCase(),
    attributeFilters,
  };
}

/**
 * Single authoritative listing filter predicate used by both MSW `/api/listings`
 * faceted queries and client-side Saved-Search Alert matching.
 */
export function matchesCatalogListingFilters(
  listing: Listing,
  filters: CatalogFilterParams,
  excludeDimension = "",
): boolean {
  if (
    excludeDimension !== "fulfillmentType" &&
    !matchesMultiFilter(listing.fulfillmentType, filters.fulfillmentType)
  ) {
    return false;
  }
  if (
    excludeDimension !== "location" &&
    filters.location &&
    filters.location !== "all" &&
    !matchesListingLocation(
      listing.location,
      filters.location,
      isBookingListing(listing) ? listing.serviceArea : [],
    )
  ) {
    return false;
  }
  if (
    excludeDimension !== "category" &&
    !matchesMultiFilter(listing.category, filters.category)
  ) {
    return false;
  }
  if (
    excludeDimension !== "gender" &&
    !matchesMultiFilter(getListingGender(listing), filters.gender, matchesGender)
  ) {
    return false;
  }
  if (
    excludeDimension !== "material" &&
    !matchesMultiFilter(getListingMaterial(listing), filters.material)
  ) {
    return false;
  }
  if (
    excludeDimension !== "brand" &&
    !matchesMultiFilter(listing.brand || "", filters.brand)
  ) {
    return false;
  }

  if (excludeDimension !== "color" && filters.color) {
    const hasColor = getListingColors(listing).some((c) =>
      matchesMultiFilter(c.color, filters.color),
    );
    if (!hasColor) return false;
  }

  if (excludeDimension !== "size" && filters.size) {
    const hasSize = getListingSizes(listing).some((s) =>
      matchesMultiFilter(s.size, filters.size),
    );
    if (!hasSize) return false;
  }

  for (const [attrKey, attrFilter] of Object.entries(filters.attributeFilters)) {
    if (excludeDimension === `attr:${attrKey}`) continue;
    const rawVal = listing.attributes?.[attrKey];
    if (!matchesMultiFilter(rawVal, attrFilter)) {
      return false;
    }
  }

  const { minPrice: itemMin, maxPrice: itemMax } = getListingPriceRange(listing);
  if (itemMax < Number(filters.minPrice || 0)) return false;
  if (
    Number.isFinite(Number(filters.maxPrice)) &&
    itemMin > Number(filters.maxPrice)
  ) {
    return false;
  }

  if (filters.searchNormalized) {
    const attrStrings = Object.values(listing.attributes || {}).flatMap((v) =>
      Array.isArray(v) ? v.map(String) : [String(v)],
    );
    const haystack = [
      listing.name,
      listing.description,
      listing.brand,
      listing.category,
      getListingGender(listing),
      listing.location?.city,
      listing.location?.subCity,
      ...(listing.tags || []),
      ...attrStrings,
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.searchNormalized)) return false;
  }

  return true;
}

/** Filters published listings for a collection slug + `CatalogFilterParams`. */
export function filterListingsByCollectionAndQuery(
  listings: readonly Listing[],
  collection: string,
  filters: CatalogFilterParams,
): Listing[] {
  return listings.filter(
    (listing) =>
      listing.status === "published" &&
      matchesCollectionSlug(listing, collection || "all") &&
      matchesCatalogListingFilters(listing, filters),
  );
}
