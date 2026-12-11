import { getVariants } from "./productHelpers.js";

/**
 * Computes admin dashboard KPIs and low-stock variant alerts.
 */
export function computeAdminMetrics(products = [], orders = [], lowStockThreshold = 5) {
  const safeProducts = Array.isArray(products) ? products : [];
  const safeOrders = Array.isArray(orders) ? orders : [];

  const publishedCount = safeProducts.filter((p) => p.status === "published").length;
  const draftCount = safeProducts.length - publishedCount;

  const lowStockVariants = [];
  for (const product of safeProducts) {
    for (const variant of getVariants(product)) {
      const stock = Math.max(0, Number(variant.stock) || 0);
      if (stock <= lowStockThreshold) {
        lowStockVariants.push({
          productId: product._id,
          productName: product.name,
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
    totalProducts: safeProducts.length,
    publishedCount,
    draftCount,
    lowStockVariants,
  };
}

function escapeCsvCell(value) {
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

/**
 * Serializes variant-first products into an RFC-4180 CSV string (one row per variant).
 */
export function exportProductsToCsv(products = []) {
  const rows = [CSV_HEADERS.join(",")];

  for (const product of products) {
    const variants = getVariants(product);
    for (const variant of variants) {
      const values = [
        product._id,
        product.name,
        product.brand,
        product.category,
        product.gender,
        product.material,
        product.status,
        product.description,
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

function parseCsvRows(text) {
  const rows = [];
  let row = [];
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

/**
 * Parses an exported or custom product CSV into variant-first product payloads.
 * Groups multiple variant rows sharing the same productId or name.
 */
export function parseProductsCsv(csvText = "") {
  const rows = parseCsvRows(String(csvText || "").trim());
  if (rows.length < 2) {
    return { products: [], errors: ["CSV must contain a header row and at least one data row."] };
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

  const grouped = new Map();
  const errors = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (colName, fallback = "") => {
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
    const variant = {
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
      grouped.set(groupKey, {
        // Preserved so importers can update an existing product instead of
        // creating a duplicate. Empty for rows with no productId column.
        productId: get("productId"),
        name,
        brand: get("brand", "Rabbit Basics"),
        category: get("category", "Top Wear"),
        gender: get("gender", "Unisex"),
        material: get("material", "Cotton"),
        status: get("status") === "published" ? "published" : "draft",
        description: get("description", `${name} imported via CSV.`),
        variants: [variant],
      });
    } else {
      grouped.get(groupKey).variants.push(variant);
    }
  }

  return {
    products: Array.from(grouped.values()),
    errors,
  };
}
