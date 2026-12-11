import { SEED_PRODUCTS } from "../data/products.js";
import {
  getProductColors,
  getProductPriceRange,
  getProductSizes,
  getProductTotalStock,
  getRelatedProductsFromList,
  getVariants,
  matchesCollectionSlug,
  matchesGender,
} from "../utils/productHelpers.js";
import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

function loadProducts() {
  return readApiStorage(API_STORAGE_KEYS.PRODUCTS, SEED_PRODUCTS);
}

function saveProducts(products) {
  return writeApiStorage(API_STORAGE_KEYS.PRODUCTS, products);
}

function appendInventoryLog(entry) {
  const logs = readApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, []);
  const nextLogs = [
    {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...logs,
  ].slice(0, 200);
  writeApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, nextLogs);
}

function matchesMultiFilter(value, filterParam, matcher = null) {
  if (!filterParam) return true;
  const accepted = Array.isArray(filterParam)
    ? filterParam
    : String(filterParam)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
  if (accepted.length === 0) return true;
  return accepted.some((entry) =>
    matcher
      ? matcher(value, entry)
      : entry.toLowerCase() === String(value || "").toLowerCase(),
  );
}

function matchesProductFilters(product, filters, excludeDimension = "") {
  if (excludeDimension !== "category" && !matchesMultiFilter(product.category, filters.category)) {
    return false;
  }
  if (
    excludeDimension !== "gender" &&
    !matchesMultiFilter(product.gender, filters.gender, matchesGender)
  ) {
    return false;
  }
  if (excludeDimension !== "material" && !matchesMultiFilter(product.material, filters.material)) {
    return false;
  }
  if (excludeDimension !== "brand" && !matchesMultiFilter(product.brand, filters.brand)) {
    return false;
  }

  if (excludeDimension !== "color" && filters.color) {
    const hasColor = getProductColors(product).some((c) =>
      matchesMultiFilter(c.color, filters.color),
    );
    if (!hasColor) return false;
  }

  if (excludeDimension !== "size" && filters.size) {
    const hasSize = getProductSizes(product).some((s) =>
      matchesMultiFilter(s.size, filters.size),
    );
    if (!hasSize) return false;
  }

  const { minPrice: itemMin, maxPrice: itemMax } = getProductPriceRange(product);
  if (itemMax < Number(filters.minPrice || 0)) return false;
  if (
    Number.isFinite(Number(filters.maxPrice)) &&
    itemMin > Number(filters.maxPrice)
  ) {
    return false;
  }

  if (filters.searchNormalized) {
    const haystack = [
      product.name,
      product.description,
      product.brand,
      product.category,
      product.gender,
      ...(product.tags || []),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.searchNormalized)) return false;
  }

  return true;
}

/**
 * Computes disjunctive (contextual) facet counts so each filter dimension reflects
 * all other active filters, preventing users from selecting zero-result options.
 */
function computeContextualFacetCounts(baseProducts, filters) {
  const counts = {
    category: {},
    gender: { Men: 0, Women: 0 },
    color: {},
    size: {},
    brand: {},
    material: {},
  };

  // Seed all options present in the collection with 0 so FilterSideBar stays
  // self-maintaining for any newly added admin brands, materials, or categories.
  for (const product of baseProducts) {
    if (product.category && !(product.category in counts.category)) {
      counts.category[product.category] = 0;
    }
    if (product.brand && !(product.brand in counts.brand)) {
      counts.brand[product.brand] = 0;
    }
    if (product.material && !(product.material in counts.material)) {
      counts.material[product.material] = 0;
    }
    for (const c of getProductColors(product)) {
      if (!(c.color in counts.color)) counts.color[c.color] = 0;
    }
    for (const s of getProductSizes(product)) {
      if (!(s.size in counts.size)) counts.size[s.size] = 0;
    }
  }

  for (const product of baseProducts) {
    if (matchesProductFilters(product, filters, "category") && product.category) {
      counts.category[product.category] =
        (counts.category[product.category] || 0) + 1;
    }
    if (matchesProductFilters(product, filters, "gender")) {
      if (matchesGender(product.gender, "Men")) counts.gender.Men += 1;
      if (matchesGender(product.gender, "Women")) counts.gender.Women += 1;
    }
    if (matchesProductFilters(product, filters, "brand") && product.brand) {
      counts.brand[product.brand] = (counts.brand[product.brand] || 0) + 1;
    }
    if (matchesProductFilters(product, filters, "material") && product.material) {
      counts.material[product.material] =
        (counts.material[product.material] || 0) + 1;
    }
    if (matchesProductFilters(product, filters, "color")) {
      for (const c of getProductColors(product)) {
        counts.color[c.color] = (counts.color[c.color] || 0) + 1;
      }
    }
    if (matchesProductFilters(product, filters, "size")) {
      for (const s of getProductSizes(product)) {
        counts.size[s.size] = (counts.size[s.size] || 0) + 1;
      }
    }
  }

  return counts;
}

function sortProducts(items, sortBy) {
  const sorted = [...items];
  switch (sortBy) {
    case "priceAsc":
      return sorted.sort(
        (a, b) => getProductPriceRange(a).minPrice - getProductPriceRange(b).minPrice,
      );
    case "priceDesc":
      return sorted.sort(
        (a, b) => getProductPriceRange(b).minPrice - getProductPriceRange(a).minPrice,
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

/**
 * Queries products with collection, facet, search, sort, and pagination support.
 */
export function getProducts(params = {}, options = {}) {
  return simulateNetwork(() => {
    const allProducts = loadProducts();
    const {
      includeDrafts = false,
      collection = "all",
      category = "",
      gender = "",
      color = "",
      size = "",
      material = "",
      brand = "",
      minPrice = 0,
      maxPrice = Number.POSITIVE_INFINITY,
      search = "",
      sortBy = "",
      isNewArrival,
      isBestSeller,
      page = 1,
      limit = 50,
    } = params;

    const searchNormalized = String(search || "").trim().toLowerCase();

    const baseProducts = allProducts.filter((product) => {
      if (!includeDrafts && product.status !== "published") return false;
      if (!matchesCollectionSlug(product, collection)) return false;
      if (typeof isNewArrival === "boolean" && product.isNewArrival !== isNewArrival) {
        return false;
      }
      if (typeof isBestSeller === "boolean" && product.isBestSeller !== isBestSeller) {
        return false;
      }
      return true;
    });

    const activeFilters = {
      category,
      gender,
      color,
      size,
      material,
      brand,
      minPrice,
      maxPrice,
      searchNormalized,
    };

    const filtered = baseProducts.filter((product) =>
      matchesProductFilters(product, activeFilters),
    );

    const sorted = sortProducts(filtered, sortBy);
    const safeLimit = Math.max(1, Number(limit) || 50);
    const totalPages = Math.max(1, Math.ceil(sorted.length / safeLimit));
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const startIndex = (safePage - 1) * safeLimit;
    const paginatedItems = sorted.slice(startIndex, startIndex + safeLimit);

    return {
      items: paginatedItems,
      total: sorted.length,
      page: safePage,
      limit: safeLimit,
      totalPages,
      facets: computeContextualFacetCounts(baseProducts, activeFilters),
    };
  }, options);
}

/**
 * Fetches a single product by `_id` or `slug`.
 * Excludes draft products unless `includeDrafts: true` is passed explicitly.
 */
export function getProductById(idOrSlug, options = {}) {
  const { includeDrafts = false, ...networkOptions } = options;
  return simulateNetwork(() => {
    const product = loadProducts().find(
      (item) => item._id === idOrSlug || item.slug === idOrSlug,
    );
    if (!product || (!includeDrafts && product.status !== "published")) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }
    return product;
  }, networkOptions);
}

/**
 * Fetches published products related by category or gender.
 */
export function getRelatedProducts(productId, limit = 4, options = {}) {
  return simulateNetwork(() => {
    const products = loadProducts().filter(
      (item) => item.status === "published",
    );
    const target = products.find((item) => item._id === productId);
    if (!target) return products.slice(0, limit);

    return getRelatedProductsFromList(products, target, limit);
  }, options);
}

/**
 * Creates a new product with variant validation.
 */
export function createProduct(payload, options = {}) {
  return simulateNetwork(() => {
    const products = loadProducts();
    if (!payload?.name?.trim()) {
      throw new ApiError(400, "Product name is required", "VALIDATION_ERROR");
    }
    if (!Array.isArray(payload.variants) || payload.variants.length === 0) {
      throw new ApiError(
        400,
        "At least one product variant is required",
        "VALIDATION_ERROR",
      );
    }

    const id = payload._id || `prod-${Date.now()}`;
    const slug =
      payload.slug ||
      payload.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const newProduct = {
      status: "draft",
      rating: 0,
      numReviews: 0,
      popularityScore: 50,
      isNewArrival: true,
      isBestSeller: false,
      careInstructions: [],
      tags: [],
      ...payload,
      _id: id,
      slug,
      createdAt: new Date().toISOString(),
    };

    saveProducts([newProduct, ...products]);
    appendInventoryLog({
      productId: newProduct._id,
      productName: newProduct.name,
      sku: "ALL",
      delta: getProductTotalStock(newProduct),
      reason: "product_created",
    });

    return newProduct;
  }, options);
}

/**
 * Updates an existing product record.
 */
export function updateProduct(productId, updates, options = {}) {
  return simulateNetwork(() => {
    const products = loadProducts();
    const idx = products.findIndex((item) => item._id === productId);
    if (idx === -1) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    const previous = products[idx];
    const updated = {
      ...previous,
      ...updates,
      _id: previous._id,
    };

    if (Array.isArray(updates.variants)) {
      const prevBySku = new Map(
        getVariants(previous).map((v) => [v.sku, Number(v.stock) || 0]),
      );
      for (const nextVar of updates.variants) {
        const nextStock = Number(nextVar.stock) || 0;
        if (prevBySku.has(nextVar.sku)) {
          const prevStock = prevBySku.get(nextVar.sku);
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

    const nextProducts = [...products];
    nextProducts[idx] = updated;
    saveProducts(nextProducts);
    return updated;
  }, options);
}

/**
 * Deletes a product by ID.
 */
export function deleteProduct(productId, options = {}) {
  return simulateNetwork(() => {
    const products = loadProducts();
    const exists = products.some((item) => item._id === productId);
    if (!exists) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }
    saveProducts(products.filter((item) => item._id !== productId));
    return { deletedId: productId };
  }, options);
}

/**
 * Adjusts stock for a specific variant SKU and records an inventory audit entry.
 */
export function adjustVariantStock(
  productId,
  sku,
  delta,
  reason = "manual_adjustment",
  options = {},
) {
  return simulateNetwork(() => {
    const products = loadProducts();
    const productIndex = products.findIndex((item) => item._id === productId);
    if (productIndex === -1) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    const product = products[productIndex];
    const variants = getVariants(product);
    const variantIndex = variants.findIndex((variant) => variant.sku === sku);
    if (variantIndex === -1) {
      throw new ApiError(404, `Variant ${sku} not found`, "VARIANT_NOT_FOUND");
    }

    const currentStock = variants[variantIndex].stock;
    const nextStock = currentStock + Number(delta);
    if (nextStock < 0) {
      throw new ApiError(
        409,
        `Insufficient stock for ${product.name} (${sku})`,
        "OUT_OF_STOCK",
      );
    }

    const nextVariants = [...variants];
    nextVariants[variantIndex] = {
      ...variants[variantIndex],
      stock: nextStock,
    };

    const nextProduct = { ...product, variants: nextVariants };
    const nextProducts = [...products];
    nextProducts[productIndex] = nextProduct;
    saveProducts(nextProducts);

    appendInventoryLog({
      productId: product._id,
      productName: product.name,
      sku,
      delta: Number(delta),
      previousStock: currentStock,
      newStock: nextStock,
      reason,
    });

    return nextProduct;
  }, options);
}

/**
 * Returns inventory adjustment audit log entries.
 */
export function getInventoryLogs(options = {}) {
  return simulateNetwork(
    () => readApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, []),
    options,
  );
}

/**
 * Retrieves a restock alert subscription for a specific variant SKU, if any.
 */
export function getRestockAlert(sku, options = {}) {
  return simulateNetwork(() => {
    const alerts = readApiStorage(API_STORAGE_KEYS.RESTOCK_ALERTS, {});
    const email = alerts[sku] || null;
    return email ? { sku, email } : null;
  }, { delayMs: 80, ...options });
}

/**
 * Registers an email notification subscription for an out-of-stock variant SKU.
 */
export function subscribeRestockAlert(sku, email, options = {}) {
  return simulateNetwork(() => {
    const trimmed = String(email || "").trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new ApiError(400, "Please enter a valid email address", "VALIDATION_ERROR");
    }
    if (!sku) {
      throw new ApiError(400, "Variant SKU is required", "VALIDATION_ERROR");
    }

    const alerts = readApiStorage(API_STORAGE_KEYS.RESTOCK_ALERTS, {});
    writeApiStorage(API_STORAGE_KEYS.RESTOCK_ALERTS, {
      ...alerts,
      [sku]: trimmed,
    });
    return { sku, email: trimmed };
  }, { delayMs: 120, ...options });
}

/**
 * Cancels an existing restock alert subscription for a variant SKU.
 */
export function cancelRestockAlert(sku, options = {}) {
  return simulateNetwork(() => {
    const alerts = readApiStorage(API_STORAGE_KEYS.RESTOCK_ALERTS, {});
    const nextAlerts = { ...alerts };
    delete nextAlerts[sku];
    writeApiStorage(API_STORAGE_KEYS.RESTOCK_ALERTS, nextAlerts);
    return { sku, cancelled: true };
  }, { delayMs: 80, ...options });
}
