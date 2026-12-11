import { getCategoryById } from "../data/taxonomy.ts";
import { isBuyNowListing, type Listing, type ListingVariant } from "../types/listing.ts";
import { getListingGender, getListingMaterial, getVariants } from "./listingHelpers.ts";

export interface LowStockVariantAlert {
  productId: string;
  productName: string;
  sku: string;
  color: string;
  size: string;
  stock: number;
}

export interface AdminMetrics {
  totalRevenue: number;
  totalOrders: number;
  pendingOrdersCount: number;
  totalProducts: number;
  publishedCount: number;
  draftCount: number;
  lowStockVariants: LowStockVariantAlert[];
}

export interface AdminOrderSummary {
  status?: string;
  totalPrice?: number;
  refundedAmount?: number;
}

/** Computes admin dashboard KPIs and low-stock variant alerts. */
export function computeAdminMetrics(
  listings: Listing[] = [],
  orders: AdminOrderSummary[] = [],
  lowStockThreshold = 5,
): AdminMetrics {
  const safeListings = Array.isArray(listings) ? listings : [];
  const safeOrders = Array.isArray(orders) ? orders : [];

  const publishedCount = safeListings.filter((p) => p.status === "published").length;
  const draftCount = safeListings.length - publishedCount;

  const lowStockVariants: LowStockVariantAlert[] = [];
  for (const listing of safeListings) {
    if (!isBuyNowListing(listing)) continue;
    for (const variant of getVariants(listing)) {
      const stock = Math.max(0, Number(variant.stock) || 0);
      if (stock <= lowStockThreshold) {
        lowStockVariants.push({
          productId: listing._id,
          productName: listing.name,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          stock,
        });
      }
    }
  }
  lowStockVariants.sort((a, b) => a.stock - b.stock);

  let totalRevenue = 0;
  let pendingOrdersCount = 0;

  for (const order of safeOrders) {
    if (order.status === "Processing") pendingOrdersCount += 1;
    if (order.status !== "Cancelled") {
      const net = Math.max(
        0,
        (Number(order.totalPrice) || 0) - (Number(order.refundedAmount) || 0),
      );
      totalRevenue += net;
    }
  }

  return {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    totalOrders: safeOrders.length,
    pendingOrdersCount,
    totalProducts: safeListings.length,
    publishedCount,
    draftCount,
    lowStockVariants,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const CSV_HEADERS = [
  "productId",
  "name",
  "brand",
  "category",
  "gender",
  "material",
  "status",
  "description",
  "sku",
  "color",
  "colorHex",
  "size",
  "price",
  "originalPrice",
  "stock",
  "imageUrl",
];

/** Serializes variant-first `buy_now` listings into an RFC-4180 CSV string (one row per variant). */
export function exportProductsToCsv(listings: Listing[] = []): string {
  const rows = [CSV_HEADERS.join(",")];

  for (const listing of listings) {
    const variants = getVariants(listing);
    for (const variant of variants) {
      const values = [
        listing._id,
        listing.name,
        listing.brand,
        listing.category,
        getListingGender(listing),
        getListingMaterial(listing),
        listing.status,
        listing.description,
        variant.sku,
        variant.color,
        variant.colorHex,
        variant.size,
        variant.price,
        variant.originalPrice ?? "",
        variant.stock,
        variant.images?.[0]?.url || "",
      ];
      rows.push(values.map(escapeCsvCell).join(","));
    }
  }

  return rows.join("\n");
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export interface ParsedCsvListingPayload {
  productId: string;
  name: string;
  brand: string;
  category: string;
  categoryId: string;
  fulfillmentType: "buy_now";
  sellerId: string;
  gender: string;
  material: string;
  attributes: {
    gender: string;
    material: string;
  };
  status: "published" | "draft";
  description: string;
  variants: ListingVariant[];
}

/**
 * Parses an exported or custom product CSV into variant-first `buy_now` listing payloads.
 * Groups multiple variant rows sharing the same productId or name.
 */
export function parseProductsCsv(csvText = ""): {
  products: ParsedCsvListingPayload[];
  errors: string[];
} {
  const rows = parseCsvRows(String(csvText || "").trim());
  if (rows.length < 2) {
    return {
      products: [],
      errors: ["CSV must contain a header row and at least one data row."],
    };
  }

  const headers = rows[0].map((h) => h.trim());
  const nameIdx = headers.indexOf("name");
  const skuIdx = headers.indexOf("sku");
  const priceIdx = headers.indexOf("price");

  if (nameIdx === -1 || skuIdx === -1 || priceIdx === -1) {
    return {
      products: [],
      errors: ['CSV headers must include at least "name", "sku", and "price".'],
    };
  }

  const grouped = new Map<string, ParsedCsvListingPayload>();
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (colName: string, fallback = ""): string => {
      const idx = headers.indexOf(colName);
      return idx !== -1 && row[idx] !== undefined ? row[idx].trim() : fallback;
    };

    const name = get("name");
    const sku = get("sku");
    const price = Number(get("price"));

    if (!name || !sku || !Number.isFinite(price) || price <= 0) {
      errors.push(`Row ${r + 1}: missing valid name, sku, or positive price.`);
      continue;
    }

    const groupKey = get("productId") || name.toLowerCase();
    const color = get("color", "Black");
    const variant: ListingVariant = {
      sku: sku.toUpperCase(),
      color,
      colorHex: get("colorHex") || color.toLowerCase(),
      size: get("size", "M"),
      price,
      originalPrice: get("originalPrice") ? Number(get("originalPrice")) : null,
      stock: Math.max(0, Number(get("stock", "0")) || 0),
      images: [
        {
          url:
            get("imageUrl") ||
            "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80",
          altText: `${name} in ${color}`,
        },
      ],
    };

    if (!grouped.has(groupKey)) {
      const categoryLabel = get("category", "Top Wear");
      const categoryNode = getCategoryById(categoryLabel);
      const gender = get("gender", "Unisex");
      const material = get("material", "Cotton");
      grouped.set(groupKey, {
        productId: get("productId"),
        name,
        brand: get("brand", "Rabbit Basics"),
        category: categoryLabel,
        categoryId: categoryNode?.id || categoryLabel.toLowerCase().replace(/\s+/g, "-"),
        fulfillmentType: "buy_now",
        sellerId: "seller-rabbit",
        gender,
        material,
        attributes: { gender, material },
        status: get("status") === "published" ? "published" : "draft",
        description: get("description", `${name} imported via CSV.`),
        variants: [variant],
      });
    } else {
      grouped.get(groupKey)!.variants.push(variant);
    }
  }

  return {
    products: Array.from(grouped.values()),
    errors,
  };
}
