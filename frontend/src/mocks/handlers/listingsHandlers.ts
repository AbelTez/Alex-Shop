import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { getFilterableAttributesForCategory } from "../../data/attributeRegistry.ts";
import { MARKETPLACE_LOCATIONS, matchesListingLocation } from "../../data/locations.ts";
import { getBoostTierWeight, isBoostCurrentlyActive } from "../../data/monetization.ts";
import { getCategoryById } from "../../data/taxonomy.ts";
import {
  isBookingListing,
  isBuyNowListing,
  type FulfillmentType,
  type Listing,
} from "../../types/listing.ts";
import {
  getListingColors,
  getListingGender,
  getListingMaterial,
  getListingPriceRange,
  getListingSizes,
  getListingTotalStock,
  getRelatedListingsFromList,
  getVariants,
  matchesCollectionSlug,
  matchesGender,
} from "../../utils/listingHelpers.ts";
import {
  applyMockDelay,
  normalizeListingRecord,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import {
  attachActiveBoostsToListings,
  loadInitialListingsWithDrafts,
  validateSellerPublishingCap,
} from "./monetizationStore.ts";

interface InventoryLogEntry {
  id: string;
  timestamp: string;
  productId: string;
  productName: string;
  sku: string;
  delta: number;
  previousStock?: number;
  newStock?: number;
  reason: string;
}

interface QueryFilterParams {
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

function loadListings(): Listing[] {
  return attachActiveBoostsToListings(loadInitialListingsWithDrafts());
}

function saveListings(listings: Listing[]): Listing[] {
  return writeMockStore(API_STORAGE_KEYS.LISTINGS, listings);
}

function appendInventoryLog(entry: Omit<InventoryLogEntry, "id" | "timestamp">): void {
  const logs = readMockStore<InventoryLogEntry[]>(API_STORAGE_KEYS.INVENTORY_LOGS, []);
  const nextLogs: InventoryLogEntry[] = [
    {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...logs,
  ].slice(0, 200);
  writeMockStore(API_STORAGE_KEYS.INVENTORY_LOGS, nextLogs);
}

function matchesMultiFilter(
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

  const valueArray = Array.isArray(value) ? value.map(String) : [String(value ?? "")];
  return accepted.some((entry) =>
    valueArray.some((val) =>
      matcher
        ? matcher(val, entry)
        : entry.toLowerCase() === val.toLowerCase(),
    ),
  );
}

function matchesListingFilters(
  listing: Listing,
  filters: QueryFilterParams,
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

function computeContextualFacetCounts(
  baseListings: Listing[],
  filters: QueryFilterParams,
  collectionSlug: string,
) {
  const counts: {
    category: Record<string, number>;
    gender: { Men: number; Women: number };
    color: Record<string, number>;
    size: Record<string, number>;
    brand: Record<string, number>;
    material: Record<string, number>;
    location: Record<string, number>;
    fulfillmentType: Record<FulfillmentType, number>;
    dynamicAttributes: Record<string, Record<string, number>>;
  } = {
    category: {},
    gender: { Men: 0, Women: 0 },
    color: {},
    size: {},
    brand: {},
    material: {},
    location: {},
    fulfillmentType: { buy_now: 0, contact_seller: 0, booking: 0 },
    dynamicAttributes: {},
  };

  for (const loc of MARKETPLACE_LOCATIONS) {
    if (loc.slug !== "all") {
      counts.location[loc.slug] = 0;
    }
  }

  const categoryTarget =
    filters.category || (collectionSlug !== "all" ? collectionSlug : "");
  const schemaFields = categoryTarget
    ? getFilterableAttributesForCategory(categoryTarget)
    : [];

  for (const listing of baseListings) {
    if (listing.category && !(listing.category in counts.category)) {
      counts.category[listing.category] = 0;
    }
    if (listing.brand && !(listing.brand in counts.brand)) {
      counts.brand[listing.brand] = 0;
    }
    const material = getListingMaterial(listing);
    if (material && !(material in counts.material)) {
      counts.material[material] = 0;
    }
    for (const c of getListingColors(listing)) {
      if (!(c.color in counts.color)) counts.color[c.color] = 0;
    }
    for (const s of getListingSizes(listing)) {
      if (!(s.size in counts.size)) counts.size[s.size] = 0;
    }
  }

  for (const field of schemaFields) {
    counts.dynamicAttributes[field.key] = {};
    if (field.type === "boolean") {
      counts.dynamicAttributes[field.key].true = 0;
      counts.dynamicAttributes[field.key].false = 0;
    } else {
      for (const opt of field.options || []) {
        counts.dynamicAttributes[field.key][opt] = 0;
      }
      for (const listing of baseListings) {
        const val = listing.attributes?.[field.key];
        const vals = Array.isArray(val) ? val : val !== undefined ? [val] : [];
        for (const entry of vals) {
          const str = String(entry);
          if (str && !(str in counts.dynamicAttributes[field.key])) {
            counts.dynamicAttributes[field.key][str] = 0;
          }
        }
      }
    }
  }

  for (const listing of baseListings) {
    if (matchesListingFilters(listing, filters, "fulfillmentType")) {
      counts.fulfillmentType[listing.fulfillmentType] += 1;
    }
    if (matchesListingFilters(listing, filters, "location")) {
      for (const loc of MARKETPLACE_LOCATIONS) {
        if (
          loc.slug !== "all" &&
          matchesListingLocation(
            listing.location,
            loc.slug,
            isBookingListing(listing) ? listing.serviceArea : [],
          )
        ) {
          counts.location[loc.slug] = (counts.location[loc.slug] || 0) + 1;
        }
      }
    }
    if (matchesListingFilters(listing, filters, "category") && listing.category) {
      counts.category[listing.category] =
        (counts.category[listing.category] || 0) + 1;
    }
    if (matchesListingFilters(listing, filters, "gender")) {
      const gender = getListingGender(listing);
      if (matchesGender(gender, "Men")) counts.gender.Men += 1;
      if (matchesGender(gender, "Women")) counts.gender.Women += 1;
    }
    if (matchesListingFilters(listing, filters, "brand") && listing.brand) {
      counts.brand[listing.brand] = (counts.brand[listing.brand] || 0) + 1;
    }
    const material = getListingMaterial(listing);
    if (matchesListingFilters(listing, filters, "material") && material) {
      counts.material[material] = (counts.material[material] || 0) + 1;
    }
    if (matchesListingFilters(listing, filters, "color")) {
      for (const c of getListingColors(listing)) {
        counts.color[c.color] = (counts.color[c.color] || 0) + 1;
      }
    }
    if (matchesListingFilters(listing, filters, "size")) {
      for (const s of getListingSizes(listing)) {
        counts.size[s.size] = (counts.size[s.size] || 0) + 1;
      }
    }

    for (const field of schemaFields) {
      if (matchesListingFilters(listing, filters, `attr:${field.key}`)) {
        const val = listing.attributes?.[field.key];
        const entries = Array.isArray(val) ? val.map(String) : val !== undefined ? [String(val)] : [];
        for (const entry of entries) {
          counts.dynamicAttributes[field.key][entry] =
            (counts.dynamicAttributes[field.key][entry] || 0) + 1;
        }
      }
    }
  }

  return counts;
}

function sortListings(items: Listing[], sortBy: string): Listing[] {
  const sorted = [...items];
  switch (sortBy) {
    case "priceAsc":
      return sorted.sort(
        (a, b) => getListingPriceRange(a).minPrice - getListingPriceRange(b).minPrice,
      );
    case "priceDesc":
      return sorted.sort(
        (a, b) => getListingPriceRange(b).minPrice - getListingPriceRange(a).minPrice,
      );
    case "popularity":
      return sorted.sort(
        (a, b) => (b.popularityScore || 0) - (a.popularityScore || 0),
      );
    case "rating":
      return sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    case "newest":
      return sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    default:
      return sorted;
  }
}

export const listingsHandlers = [
  http.get("/api/listings", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const sp = url.searchParams;

    const includeDrafts = sp.get("includeDrafts") === "true";
    const collection = sp.get("collection") || "all";
    const category = sp.get("category") || "";
    const fulfillmentType = sp.get("fulfillmentType") || "";
    const location = sp.get("location") || "";
    const gender = sp.get("gender") || "";
    const color = sp.get("color") || "";
    const size = sp.get("size") || "";
    const material = sp.get("material") || "";
    const brand = sp.get("brand") || "";
    const minPrice = Number(sp.get("minPrice") || 0);
    const maxPriceParam = sp.get("maxPrice");
    const maxPrice =
      maxPriceParam !== null && maxPriceParam !== "" && maxPriceParam !== "Infinity"
        ? Number(maxPriceParam)
        : Number.POSITIVE_INFINITY;
    const search = sp.get("search") || "";
    const sortBy = sp.get("sortBy") || "";
    const isNewArrivalParam = sp.get("isNewArrival");
    const isBestSellerParam = sp.get("isBestSeller");
    const page = Number(sp.get("page") || 1);
    const limit = Number(sp.get("limit") || 50);

    const attributeFilters: Record<string, string> = {};
    for (const [k, v] of sp.entries()) {
      if (k.startsWith("attr_") && v) {
        attributeFilters[k.slice(5)] = v;
      }
    }

    const searchNormalized = search.trim().toLowerCase();
    const allListings = loadListings();

    const baseListings = allListings.filter((listing) => {
      if (!includeDrafts && listing.status !== "published") return false;
      if (!matchesCollectionSlug(listing, collection)) return false;
      if (
        isNewArrivalParam === "true" &&
        listing.isNewArrival !== true
      ) {
        return false;
      }
      if (
        isBestSellerParam === "true" &&
        listing.isBestSeller !== true
      ) {
        return false;
      }
      return true;
    });

    const activeFilters: QueryFilterParams = {
      category,
      fulfillmentType,
      location,
      gender,
      color,
      size,
      material,
      brand,
      minPrice,
      maxPrice,
      searchNormalized,
      attributeFilters,
    };

    const filtered = baseListings.filter((listing) =>
      matchesListingFilters(listing, activeFilters),
    );

    const sorted = sortListings(filtered, sortBy);
    const safeLimit = Math.max(1, Number.isFinite(limit) ? limit : 50);
    const totalPages = Math.max(1, Math.ceil(sorted.length / safeLimit));
    const safePage = Math.min(
      Math.max(1, Number.isFinite(page) ? page : 1),
      totalPages,
    );
    const startIndex = (safePage - 1) * safeLimit;
    const paginatedItems = sorted.slice(startIndex, startIndex + safeLimit);

    // Keep promoted placements in a separate list so organic counts, pagination,
    // and disjunctive facet badges remain mathematically invariant.
    const promotedItems = baseListings
      .filter(
        (listing) =>
          listing.status === "published" &&
          isBoostCurrentlyActive(listing.activeBoost) &&
          matchesListingFilters(listing, activeFilters),
      )
      .sort(
        (a, b) =>
          getBoostTierWeight(b.activeBoost?.tier) -
          getBoostTierWeight(a.activeBoost?.tier),
      )
      .slice(0, 3);

    return HttpResponse.json({
      items: paginatedItems,
      promotedItems,
      total: sorted.length,
      page: safePage,
      limit: safeLimit,
      totalPages,
      facets: computeContextualFacetCounts(baseListings, activeFilters, collection),
    });
  }),

  http.get("/api/listings/:idOrSlug/related", async ({ params, request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") || 4);
    const published = loadListings().filter((item) => item.status === "published");
    const target = published.find(
      (item) => item._id === params.idOrSlug || item.slug === params.idOrSlug,
    );
    if (!target) {
      return HttpResponse.json(published.slice(0, limit));
    }
    return HttpResponse.json(getRelatedListingsFromList(published, target, limit));
  }),

  http.get("/api/listings/:idOrSlug", async ({ params, request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const includeDrafts = url.searchParams.get("includeDrafts") === "true";
    const idOrSlug = String(params.idOrSlug || "");
    const listing = loadListings().find(
      (item) => item._id === idOrSlug || item.slug === idOrSlug,
    );

    if (!listing || (!includeDrafts && listing.status !== "published")) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    return HttpResponse.json(listing);
  }),

  http.post("/api/listings", async ({ request }) => {
    await applyMockDelay(request);
    const payload = (await request.json()) as Record<string, unknown>;
    const listings = loadListings();

    const name = String(payload?.name || "").trim();
    if (!name) {
      return HttpResponse.json(
        { message: "Listing name is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const categoryLabel = String(payload.category || "Top Wear");
    const categoryNode = getCategoryById(
      String(payload.categoryId || categoryLabel),
    );
    const fulfillmentType: FulfillmentType =
      payload.fulfillmentType === "contact_seller" ||
      payload.fulfillmentType === "booking" ||
      payload.fulfillmentType === "buy_now"
        ? payload.fulfillmentType
        : categoryNode?.defaultFulfillmentType || "buy_now";

    if (
      fulfillmentType === "buy_now" &&
      (!Array.isArray(payload.variants) || payload.variants.length === 0)
    ) {
      return HttpResponse.json(
        {
          message: "At least one product variant is required",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const { adminOverride: rawAdminOverride, ...cleanPayload } = payload;
    const targetStatus = String(cleanPayload.status || "draft");
    const targetSellerId = String(cleanPayload.sellerId || "seller-rabbit");
    const capCheck = validateSellerPublishingCap({
      listings,
      sellerId: targetSellerId,
      targetStatus,
      adminOverride: Boolean(rawAdminOverride),
    });
    if (!capCheck.allowed) {
      return HttpResponse.json(
        {
          message: `Starter Free plan limit reached (${capCheck.currentCount}/${capCheck.limit} active listings). Upgrade to Merchant Pro or save as draft.`,
          code: "PLAN_LIMIT_REACHED",
          currentCount: capCheck.currentCount,
          limit: capCheck.limit,
          planTier: capCheck.planTier,
        },
        { status: 402 },
      );
    }

    const id = String(cleanPayload._id || `lst-${Date.now()}`);
    const slug =
      String(cleanPayload.slug || "") ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const newListing = normalizeListingRecord({
      status: "draft",
      moderationStatus:
        targetStatus === "published" ? "approved" : "pending_review",
      rating: 0,
      numReviews: 0,
      popularityScore: 50,
      isNewArrival: true,
      isBestSeller: false,
      careInstructions: [],
      tags: [],
      ...cleanPayload,
      fulfillmentType,
      categoryId: categoryNode?.id || String(cleanPayload.categoryId || "top-wear"),
      category: categoryNode?.name || categoryLabel,
      _id: id,
      slug,
      createdAt: new Date().toISOString(),
    });

    saveListings([newListing, ...listings]);
    appendInventoryLog({
      productId: newListing._id,
      productName: newListing.name,
      sku: "ALL",
      delta: getListingTotalStock(newListing),
      reason: "product_created",
    });

    return HttpResponse.json(newListing, { status: 201 });
  }),

  http.patch("/api/listings/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const updates = (await request.json()) as Record<string, unknown>;
    const listings = loadListings();
    const idx = listings.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const previous = listings[idx];
    const { adminOverride: rawAdminOverride, ...cleanUpdates } = updates;
    const nextStatus = String(cleanUpdates.status || previous.status);
    if (previous.status !== "published" && nextStatus === "published") {
      const capCheck = validateSellerPublishingCap({
        listings,
        sellerId: previous.sellerId || "seller-rabbit",
        excludeListingId: previous._id,
        targetStatus: nextStatus,
        adminOverride: Boolean(rawAdminOverride),
      });
      if (!capCheck.allowed) {
        return HttpResponse.json(
          {
            message: `Starter Free plan limit reached (${capCheck.currentCount}/${capCheck.limit} active listings). Upgrade to Merchant Pro or save as draft.`,
            code: "PLAN_LIMIT_REACHED",
            currentCount: capCheck.currentCount,
            limit: capCheck.limit,
            planTier: capCheck.planTier,
          },
          { status: 402 },
        );
      }
    }

    const updated = normalizeListingRecord({
      ...previous,
      ...cleanUpdates,
      moderationStatus:
        cleanUpdates.moderationStatus ||
        (nextStatus === "published" && previous.status !== "published"
          ? "approved"
          : previous.moderationStatus),
      _id: previous._id,
    });

    if (Array.isArray(updates.variants) && isBuyNowListing(updated)) {
      const prevBySku = new Map(
        getVariants(previous).map((v) => [v.sku, Number(v.stock) || 0]),
      );
      for (const nextVar of updated.variants) {
        const nextStock = Number(nextVar.stock) || 0;
        if (prevBySku.has(nextVar.sku)) {
          const prevStock = prevBySku.get(nextVar.sku)!;
          if (nextStock !== prevStock) {
            appendInventoryLog({
              productId: updated._id,
              productName: updated.name,
              sku: nextVar.sku,
              delta: nextStock - prevStock,
              previousStock: prevStock,
              newStock: nextStock,
              reason: "admin_product_edit",
            });
          }
        } else if (nextStock > 0) {
          appendInventoryLog({
            productId: updated._id,
            productName: updated.name,
            sku: nextVar.sku,
            delta: nextStock,
            previousStock: 0,
            newStock: nextStock,
            reason: "variant_added",
          });
        }
      }
    }

    const nextListings = [...listings];
    nextListings[idx] = updated;
    saveListings(nextListings);
    return HttpResponse.json(updated);
  }),

  http.delete("/api/listings/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const listings = loadListings();
    const targetId = String(params.id || "");
    if (!listings.some((item) => item._id === targetId)) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }
    saveListings(listings.filter((item) => item._id !== targetId));
    return HttpResponse.json({ deletedId: targetId });
  }),

  http.post("/api/listings/:id/stock", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      sku: string;
      delta: number;
      reason?: string;
    };
    const listings = loadListings();
    const idx = listings.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const listing = listings[idx];
    if (!isBuyNowListing(listing)) {
      return HttpResponse.json(
        { message: "Listing does not carry SKU inventory", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const variants = [...getVariants(listing)];
    const vIdx = variants.findIndex((variant) => variant.sku === body.sku);
    if (vIdx === -1) {
      return HttpResponse.json(
        { message: `Variant ${body.sku} not found`, code: "VARIANT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const currentStock = variants[vIdx].stock;
    const nextStock = currentStock + Number(body.delta);
    if (nextStock < 0) {
      return HttpResponse.json(
        {
          message: `Insufficient stock for ${listing.name} (${body.sku})`,
          code: "OUT_OF_STOCK",
        },
        { status: 409 },
      );
    }

    variants[vIdx] = { ...variants[vIdx], stock: nextStock };
    const nextListing = { ...listing, variants };
    const nextListings = [...listings];
    nextListings[idx] = nextListing;
    saveListings(nextListings);

    appendInventoryLog({
      productId: listing._id,
      productName: listing.name,
      sku: body.sku,
      delta: Number(body.delta),
      previousStock: currentStock,
      newStock: nextStock,
      reason: body.reason || "manual_adjustment",
    });

    return HttpResponse.json(nextListing);
  }),

  http.get("/api/inventory-logs", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(
      readMockStore<InventoryLogEntry[]>(API_STORAGE_KEYS.INVENTORY_LOGS, []),
    );
  }),

  http.get("/api/restock-alerts/:sku", async ({ params, request }) => {
    await applyMockDelay(request);
    const sku = String(params.sku || "");
    const alerts = readMockStore<Record<string, string>>(
      API_STORAGE_KEYS.RESTOCK_ALERTS,
      {},
    );
    const email = alerts[sku] || null;
    return HttpResponse.json(email ? { sku, email } : null);
  }),

  http.post("/api/restock-alerts", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { sku?: string; email?: string };
    const trimmed = String(body?.email || "").trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (!body?.sku) {
      return HttpResponse.json(
        { message: "Variant SKU is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    const alerts = readMockStore<Record<string, string>>(
      API_STORAGE_KEYS.RESTOCK_ALERTS,
      {},
    );
    writeMockStore(API_STORAGE_KEYS.RESTOCK_ALERTS, {
      ...alerts,
      [body.sku]: trimmed,
    });
    return HttpResponse.json({ sku: body.sku, email: trimmed }, { status: 201 });
  }),

  http.delete("/api/restock-alerts/:sku", async ({ params, request }) => {
    await applyMockDelay(request);
    const sku = String(params.sku || "");
    const alerts = readMockStore<Record<string, string>>(
      API_STORAGE_KEYS.RESTOCK_ALERTS,
      {},
    );
    const nextAlerts = { ...alerts };
    delete nextAlerts[sku];
    writeMockStore(API_STORAGE_KEYS.RESTOCK_ALERTS, nextAlerts);
    return HttpResponse.json({ sku, cancelled: true });
  }),
];
