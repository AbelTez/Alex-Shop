/**
 * Pure helper utilities for deriving display, pricing, gallery, and inventory
 * data from variant-first product records.
 */

export const COLLECTION_SLUGS = {
  ALL: "all",
  WOMEN: "women",
  MEN: "men",
  TOP_WEAR: "top-wear",
  BOTTOM_WEAR: "bottom-wear",
  ACCESSORIES: "accessories",
};

/**
 * Returns all variants on a product safely as an array.
 * @param {object|null|undefined} product
 * @returns {Array<object>}
 */
export function getVariants(product) {
  return Array.isArray(product?.variants) ? product.variants : [];
}

/**
 * Picks the best default variant (first in-stock variant, falling back to the first variant).
 * @param {object|null|undefined} product
 * @returns {object|null}
 */
export function getDefaultVariant(product) {
  const variants = getVariants(product);
  if (variants.length === 0) return null;
  return variants.find((variant) => variant.stock > 0) || variants[0];
}

/**
 * Finds the exact variant matching a color and size pair.
 * @param {object|null|undefined} product
 * @param {string} color
 * @param {string} size
 * @returns {object|null}
 */
export function findVariant(product, color, size) {
  const variants = getVariants(product);
  if (!color || !size) return null;
  return (
    variants.find(
      (variant) =>
        variant.color.toLowerCase() === color.toLowerCase() &&
        variant.size.toLowerCase() === size.toLowerCase(),
    ) || null
  );
}

/**
 * Deduplicates product colors while tracking whether at least one size in that color is in stock.
 * @param {object|null|undefined} product
 * @returns {Array<{color: string, colorHex: string, inStock: boolean}>}
 */
export function getProductColors(product) {
  const variants = getVariants(product);
  const byColor = new Map();

  for (const variant of variants) {
    const key = variant.color;
    const existing = byColor.get(key);
    if (!existing) {
      byColor.set(key, {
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

/**
 * Returns unique sizes for a product, optionally scoped to a selected color to show live availability.
 * @param {object|null|undefined} product
 * @param {string} [selectedColor]
 * @returns {Array<{size: string, inStock: boolean, stock: number}>}
 */
export function getProductSizes(product, selectedColor = "") {
  const variants = getVariants(product);
  const bySize = new Map();

  for (const variant of variants) {
    const matchesColor =
      !selectedColor ||
      variant.color.toLowerCase() === selectedColor.toLowerCase();

    const existing = bySize.get(variant.size);
    const availableStock = matchesColor ? variant.stock : 0;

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

/**
 * Resolves the gallery images for a product, preferring the selected color's variant images.
 * @param {object|null|undefined} product
 * @param {string} [preferredColor]
 * @returns {Array<{url: string, altText: string}>}
 */
export function getProductDisplayImages(product, preferredColor = "") {
  const variants = getVariants(product);

  if (preferredColor) {
    const colorVariant = variants.find(
      (variant) =>
        variant.color.toLowerCase() === preferredColor.toLowerCase() &&
        Array.isArray(variant.images) &&
        variant.images.length > 0,
    );
    if (colorVariant) return colorVariant.images;
  }

  const defaultVariant = getDefaultVariant(product);
  if (defaultVariant?.images?.length > 0) {
    return defaultVariant.images;
  }

  if (Array.isArray(product?.images) && product.images.length > 0) {
    return product.images;
  }

  return [
    {
      url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80",
      altText: product?.name || "Product image",
    },
  ];
}

/**
 * Computes effective price, original price, min/max bounds, and discount percentage across variants.
 * @param {object|null|undefined} product
 * @param {object|null} [activeVariant]
 * @returns {{price: number, originalPrice: number|null, minPrice: number, maxPrice: number, hasPriceRange: boolean, discountPercent: number}}
 */
export function getProductPriceRange(product, activeVariant = null) {
  const variants = getVariants(product);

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

  if (variants.length === 0) {
    const fallbackPrice = Number(product?.price) || 0;
    const fallbackOriginal = Number(product?.originalPrice) || null;
    return {
      price: fallbackPrice,
      originalPrice: fallbackOriginal,
      minPrice: fallbackPrice,
      maxPrice: fallbackPrice,
      hasPriceRange: false,
      discountPercent: 0,
    };
  }

  const prices = variants.map((variant) => variant.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const leadVariant = getDefaultVariant(product) || variants[0];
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

/**
 * Sums remaining inventory across all variants (or a specific color).
 * @param {object|null|undefined} product
 * @param {string} [color]
 * @returns {number}
 */
export function getProductTotalStock(product, color = "") {
  return getVariants(product).reduce((sum, variant) => {
    if (color && variant.color.toLowerCase() !== color.toLowerCase()) {
      return sum;
    }
    return sum + Math.max(0, Number(variant.stock) || 0);
  }, 0);
}

/**
 * Shared gender matching rule used by both collection routes and facet filters.
 * Treats "Unisex" products as matching both "Men" and "Women" filters.
 * @param {string|null|undefined} productGender
 * @param {string|null|undefined} targetGender
 * @returns {boolean}
 */
export function matchesGender(productGender, targetGender) {
  const normalizedProduct = String(productGender || "").trim().toLowerCase();
  const normalizedTarget = String(targetGender || "").trim().toLowerCase();
  if (!normalizedTarget) return true;
  if (!normalizedProduct) return false;
  if (normalizedProduct === normalizedTarget) return true;
  return (
    normalizedProduct === "unisex" &&
    (normalizedTarget === "men" || normalizedTarget === "women")
  );
}

/**
 * Matches a product against the route collection slug (/collections/:collection).
 * @param {object|null|undefined} product
 * @param {string} [collectionSlug]
 * @returns {boolean}
 */
export function matchesCollectionSlug(product, collectionSlug = "all") {
  if (!product) return false;
  const normalized = String(collectionSlug || "all").trim().toLowerCase();
  const category = String(product?.category || "").trim().toLowerCase();

  if (normalized === COLLECTION_SLUGS.ALL) return true;
  if (normalized === COLLECTION_SLUGS.WOMEN) {
    return matchesGender(product?.gender, "Women");
  }
  if (normalized === COLLECTION_SLUGS.MEN) {
    return matchesGender(product?.gender, "Men");
  }
  if (normalized === COLLECTION_SLUGS.TOP_WEAR) {
    return category === "top wear";
  }
  if (normalized === COLLECTION_SLUGS.BOTTOM_WEAR) {
    return category === "bottom wear";
  }
  if (normalized === COLLECTION_SLUGS.ACCESSORIES) {
    return category === "accessories";
  }
  return Boolean(category) && category.replace(/\s+/g, "-") === normalized;
}

/**
 * Classifies inventory count into a UI-ready stock tier.
 * @param {number} stock
 * @returns {{status: "out"|"low"|"in", label: string, toneClass: string}}
 */
export function getStockStatus(stock) {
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

/**
 * Ranks related products sharing the same category or gender.
 * @param {Array<object>} products
 * @param {object|null|undefined} targetProduct
 * @param {number} [limit]
 * @returns {Array<object>}
 */
export function getRelatedProductsFromList(products, targetProduct, limit = 4) {
  if (!Array.isArray(products) || !targetProduct) return [];
  return products
    .filter((item) => item._id !== targetProduct._id)
    .sort((a, b) => {
      const aScore =
        (a.category === targetProduct.category ? 2 : 0) +
        (a.gender === targetProduct.gender ? 1 : 0);
      const bScore =
        (b.category === targetProduct.category ? 2 : 0) +
        (b.gender === targetProduct.gender ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}

/**
 * Selects complementary cross-category products ("Complete the Look") compatible with target gender.
 * @param {Array<object>} products
 * @param {object|null|undefined} targetProduct
 * @param {number} [limit]
 * @returns {Array<object>}
 */
export function getComplementaryProducts(products, targetProduct, limit = 3) {
  if (!Array.isArray(products) || !targetProduct) return [];
  const targetCat = String(targetProduct.category || "").toLowerCase();
  const desiredCategories =
    targetCat === "top wear"
      ? ["bottom wear", "accessories"]
      : targetCat === "bottom wear"
        ? ["top wear", "accessories"]
        : ["top wear", "bottom wear"];

  const candidates = products.filter(
    (item) =>
      item._id !== targetProduct._id &&
      desiredCategories.includes(String(item.category || "").toLowerCase()) &&
      (matchesGender(item.gender, targetProduct.gender) ||
        String(targetProduct.gender || "").toLowerCase() === "unisex" ||
        String(item.gender || "").toLowerCase() === "unisex"),
  );

  // Pick one item per complementary category first for a balanced outfit suggestion
  const picked = [];
  const usedIds = new Set();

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
