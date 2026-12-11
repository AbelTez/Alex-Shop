/**
 * Seed product catalog using a variant-first data model.
 * Each sellable unit lives inside `variants[]` with its own SKU, color, size,
 * price, stock, and color-specific gallery images.
 */

function createVariants(skuPrefix, colorConfigs, sizes, basePrice, originalPrice = null) {
  const variants = [];

  for (const colorCfg of colorConfigs) {
    for (const size of sizes) {
      const sizePriceDelta =
        typeof colorCfg.sizePriceDeltas?.[size] === "number"
          ? colorCfg.sizePriceDeltas[size]
          : 0;
      const stockOverride = colorCfg.stockBySize?.[size];
      const stock =
        typeof stockOverride === "number"
          ? stockOverride
          : colorCfg.defaultStock ?? 6;

      variants.push({
        sku: `${skuPrefix}-${colorCfg.code}-${size}`.toUpperCase(),
        color: colorCfg.color,
        colorHex: colorCfg.colorHex,
        size,
        price: basePrice + sizePriceDelta,
        originalPrice: originalPrice ? originalPrice + sizePriceDelta : null,
        stock,
        images: colorCfg.images,
      });
    }
  }

  return variants;
}

export const SEED_PRODUCTS = [
  {
    _id: "prod-001",
    slug: "urban-tailored-bomber-jacket",
    name: "Urban Tailored Bomber Jacket",
    description:
      "Structured everyday bomber crafted from water-resistant matte shell fabric with brushed lining, ribbed cuffs, and dual storm pockets.",
    brand: "Urban Threads",
    category: "Top Wear",
    gender: "Men",
    material: "Polyester",
    fit: "Regular Fit",
    careInstructions: [
      "Machine wash cold on gentle cycle",
      "Do not bleach or tumble dry",
      "Cool iron inside out if needed",
    ],
    modelInfo: "Model is 6'1\" (185 cm) and wears size M",
    status: "published",
    isNewArrival: true,
    isBestSeller: true,
    rating: 4.8,
    numReviews: 24,
    popularityScore: 98,
    createdAt: "2026-11-28T10:00:00.000Z",
    tags: ["jacket", "outerwear", "bomber", "winter"],
    variants: createVariants(
      "UT-BMB",
      [
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 4, M: 7, L: 5, XL: 0 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
              altText: "Urban Tailored Bomber Jacket in Black front view",
            },
            {
              url: "https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=80",
              altText: "Urban Tailored Bomber Jacket in Black detail view",
            },
          ],
        },
        {
          color: "Blue",
          colorHex: "#1E3A8A",
          code: "BLU",
          stockBySize: { S: 3, M: 6, L: 2, XL: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=900&q=80",
              altText: "Urban Tailored Bomber Jacket in Blue",
            },
            {
              url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80",
              altText: "Urban Tailored Bomber Jacket in Blue alternate",
            },
          ],
        },
        {
          color: "Green",
          colorHex: "#14532D",
          code: "GRN",
          stockBySize: { S: 2, M: 5, L: 3, XL: 1 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=80",
              altText: "Urban Tailored Bomber Jacket in Forest Green",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      120,
      160,
    ),
  },
  {
    _id: "prod-002",
    slug: "silk-drape-wrap-blouse",
    name: "Silk Drape Wrap Blouse",
    description:
      "Fluid long-sleeve blouse with an adjustable waist tie and pearlescent cuff buttons for effortless desk-to-dinner styling.",
    brand: "Elegant Edge",
    category: "Top Wear",
    gender: "Women",
    material: "Polyester",
    fit: "Relaxed Fit",
    careInstructions: [
      "Hand wash cold or dry clean",
      "Line dry in shade",
    ],
    modelInfo: "Model is 5'8\" (173 cm) and wears size S",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.9,
    numReviews: 18,
    popularityScore: 91,
    createdAt: "2026-12-01T09:30:00.000Z",
    tags: ["blouse", "top", "women", "formal"],
    variants: createVariants(
      "EE-WRP",
      [
        {
          color: "White",
          colorHex: "#F9FAFB",
          code: "WHT",
          stockBySize: { S: 8, M: 9, L: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&q=80",
              altText: "Silk Drape Wrap Blouse in White",
            },
          ],
        },
        {
          color: "Pink",
          colorHex: "#EC4899",
          code: "PNK",
          stockBySize: { S: 5, M: 4, L: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1544867560-96287521d7b9?w=900&q=80",
              altText: "Silk Drape Wrap Blouse in Pink",
            },
          ],
        },
      ],
      ["S", "M", "L"],
      84,
      105,
    ),
  },
  {
    _id: "prod-003",
    slug: "heavyweight-essential-hoodie",
    name: "Heavyweight Essential Hoodie",
    description:
      "420 GSM organic combed cotton fleece hoodie with drop shoulders, double-lined hood, and zero-twist loopback interior.",
    brand: "Bold Basics",
    category: "Top Wear",
    gender: "Unisex",
    material: "Cotton",
    fit: "Oversized Boxy",
    careInstructions: [
      "Machine wash cold with like colors",
      "Tumble dry low",
    ],
    modelInfo: "Model is 5'11\" (180 cm) and wears size M",
    status: "published",
    isNewArrival: true,
    isBestSeller: true,
    rating: 4.7,
    numReviews: 42,
    popularityScore: 96,
    createdAt: "2026-11-20T14:00:00.000Z",
    tags: ["hoodie", "fleece", "cotton", "unisex"],
    variants: createVariants(
      "BB-HDY",
      [
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 10, M: 12, L: 8, XL: 6, XXL: 3 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=80",
              altText: "Heavyweight Essential Hoodie in Black",
            },
          ],
        },
        {
          color: "Purple",
          colorHex: "#7C3AED",
          code: "PRP",
          stockBySize: { S: 4, M: 5, L: 0, XL: 3, XXL: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80",
              altText: "Heavyweight Essential Hoodie in Purple",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL", "XXL"],
      85,
      null,
    ),
  },
  {
    _id: "prod-004",
    slug: "organic-crewneck-tee",
    name: "Organic Crewneck Tee",
    description:
      "Breathable jersey tee knit from long-staple organic cotton with a reinforced collar rib that holds its shape wash after wash.",
    brand: "Classic Wear",
    category: "Top Wear",
    gender: "Men",
    material: "Cotton",
    fit: "Regular Fit",
    careInstructions: ["Machine wash cold", "Tumble dry low"],
    modelInfo: "Model is 6'0\" (183 cm) and wears size M",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.5,
    numReviews: 31,
    popularityScore: 84,
    createdAt: "2026-11-15T11:00:00.000Z",
    tags: ["t-shirt", "tee", "basic", "cotton"],
    variants: createVariants(
      "CW-TEE",
      [
        {
          color: "White",
          colorHex: "#F9FAFB",
          code: "WHT",
          stockBySize: { S: 15, M: 20, L: 14, XL: 10 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80",
              altText: "Organic Crewneck Tee in White",
            },
          ],
        },
        {
          color: "Red",
          colorHex: "#DC2626",
          code: "RED",
          stockBySize: { S: 6, M: 9, L: 7, XL: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
              altText: "Organic Crewneck Tee in Red",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      40,
      null,
    ),
  },
  {
    _id: "prod-005",
    slug: "selvedge-straight-denim-jeans",
    name: "Selvedge Straight Denim Jeans",
    description:
      "13.5 oz Japanese-inspired stretch selvedge denim cut in a clean straight leg with antique brass rivets.",
    brand: "Denim Co",
    category: "Bottom Wear",
    gender: "Men",
    material: "Cotton",
    fit: "Straight Fit",
    careInstructions: [
      "Wash inside out in cold water",
      "Hang dry to preserve indigo tone",
    ],
    modelInfo: "Model is 6'1\" (185 cm) and wears size M",
    status: "published",
    isNewArrival: true,
    isBestSeller: true,
    rating: 4.8,
    numReviews: 19,
    popularityScore: 89,
    createdAt: "2026-11-24T08:00:00.000Z",
    tags: ["jeans", "denim", "pants", "men"],
    variants: createVariants(
      "DC-JNS",
      [
        {
          color: "Blue",
          colorHex: "#1D4ED8",
          code: "BLU",
          stockBySize: { S: 5, M: 8, L: 6, XL: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
              altText: "Selvedge Straight Denim Jeans in Indigo Blue",
            },
          ],
        },
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 3, M: 6, L: 5, XL: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
              altText: "Selvedge Straight Denim Jeans in Washed Black",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      95,
      115,
    ),
  },
  {
    _id: "prod-006",
    slug: "merino-ribbed-cardigan",
    name: "Merino Ribbed Cardigan",
    description:
      "Fine-gauge extra-soft wool cardigan featuring tortoise buttons, ribbed placket, and breathable warmth for layering.",
    brand: "Chic Comfort",
    category: "Top Wear",
    gender: "Women",
    material: "Wool",
    fit: "Tailored Slim",
    careInstructions: ["Hand wash cold with wool detergent", "Dry flat"],
    modelInfo: "Model is 5'7\" (170 cm) and wears size S",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.6,
    numReviews: 14,
    popularityScore: 82,
    createdAt: "2026-11-29T12:15:00.000Z",
    tags: ["cardigan", "knitwear", "wool", "women"],
    variants: createVariants(
      "CC-CRD",
      [
        {
          color: "Yellow",
          colorHex: "#EAB308",
          code: "YLW",
          stockBySize: { S: 5, M: 6, L: 3 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&q=80",
              altText: "Merino Ribbed Cardigan in Ochre Yellow",
            },
          ],
        },
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 4, M: 7, L: 5 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=900&q=80",
              altText: "Merino Ribbed Cardigan in Black",
            },
          ],
        },
      ],
      ["S", "M", "L"],
      110,
      135,
    ),
  },
  {
    _id: "prod-007",
    slug: "high-waist-pleated-trousers",
    name: "High-Waist Pleated Trousers",
    description:
      "Tailored high-rise trousers with crisp front pleats, concealed hook-and-bar closure, and breathable wool-blend drape.",
    brand: "Modern Fit",
    category: "Bottom Wear",
    gender: "Women",
    material: "Wool",
    fit: "Relaxed Tapered",
    careInstructions: ["Dry clean recommended", "Steam on low heat"],
    modelInfo: "Model is 5'9\" (175 cm) and wears size M",
    status: "published",
    isNewArrival: false,
    isBestSeller: true,
    rating: 4.9,
    numReviews: 27,
    popularityScore: 93,
    createdAt: "2026-11-10T16:45:00.000Z",
    tags: ["trousers", "pants", "tailored", "women"],
    variants: createVariants(
      "MF-TRS",
      [
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 6, M: 8, L: 5, XL: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1544867560-96287521d7b9?w=900&q=80",
              altText: "High-Waist Pleated Trousers in Black",
            },
          ],
        },
        {
          color: "Green",
          colorHex: "#15803D",
          code: "GRN",
          stockBySize: { S: 3, M: 4, L: 2, XL: 0 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
              altText: "High-Waist Pleated Trousers in Sage Green",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      125,
      150,
    ),
  },
  {
    _id: "prod-008",
    slug: "breeze-linen-resort-shirt",
    name: "Breeze Linen Resort Shirt",
    description:
      "Lightweight camp-collar shirt woven for warm afternoons, finished with side-hem vents and breathable natural texture.",
    brand: "Beach Breeze",
    category: "Top Wear",
    gender: "Women",
    material: "Cotton",
    fit: "Relaxed Fit",
    careInstructions: ["Machine wash cold gentle", "Hang dry"],
    modelInfo: "Model is 5'8\" (173 cm) and wears size S",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.4,
    numReviews: 11,
    popularityScore: 76,
    createdAt: "2026-12-03T10:20:00.000Z",
    tags: ["shirt", "summer", "linen", "women"],
    variants: createVariants(
      "BZ-RST",
      [
        {
          color: "White",
          colorHex: "#F9FAFB",
          code: "WHT",
          stockBySize: { S: 7, M: 9, L: 5 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=900&q=80",
              altText: "Breeze Linen Resort Shirt in White",
            },
          ],
        },
        {
          color: "Blue",
          colorHex: "#3B82F6",
          code: "BLU",
          stockBySize: { S: 4, M: 5, L: 3 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80",
              altText: "Breeze Linen Resort Shirt in Sky Blue",
            },
          ],
        },
      ],
      ["S", "M", "L"],
      68,
      null,
    ),
  },
  {
    _id: "prod-009",
    slug: "motion-tech-track-joggers",
    name: "Motion Tech Track Joggers",
    description:
      "Four-way stretch athletic joggers with zip ankle gussets, moisture-wicking weave, and hidden phone zip pocket.",
    brand: "Sporty Vibes",
    category: "Bottom Wear",
    gender: "Men",
    material: "Polyester",
    fit: "Athletic Taper",
    careInstructions: ["Machine wash cold", "Do not use fabric softeners"],
    modelInfo: "Model is 6'2\" (188 cm) and wears size L",
    status: "published",
    isNewArrival: false,
    isBestSeller: false,
    rating: 4.6,
    numReviews: 22,
    popularityScore: 80,
    createdAt: "2026-11-08T15:00:00.000Z",
    tags: ["joggers", "athletic", "pants", "men"],
    variants: createVariants(
      "SV-JGR",
      [
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 6, M: 10, L: 8, XL: 5 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
              altText: "Motion Tech Track Joggers in Black",
            },
          ],
        },
        {
          color: "Red",
          colorHex: "#EF4444",
          code: "RED",
          stockBySize: { S: 3, M: 4, L: 4, XL: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=80",
              altText: "Motion Tech Track Joggers in Crimson Accent",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      75,
      95,
    ),
  },
  {
    _id: "prod-010",
    slug: "minimalist-chronograph-watch",
    name: "Minimalist Chronograph Watch",
    description:
      "Brushed stainless steel 40mm case with sapphire crystal glass, quick-release leather strap, and 5 ATM water resistance.",
    brand: "Street Style",
    category: "Accessories",
    gender: "Unisex",
    material: "Polyester",
    fit: "One Size Adjustable",
    careInstructions: ["Wipe clean with microfiber cloth"],
    modelInfo: "Case diameter: 40mm; strap width: 20mm",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.9,
    numReviews: 35,
    popularityScore: 92,
    createdAt: "2026-12-04T09:00:00.000Z",
    tags: ["watch", "accessory", "gift", "unisex"],
    variants: createVariants(
      "SS-WTC",
      [
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { M: 11 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80",
              altText: "Minimalist Chronograph Watch in Matte Black",
            },
          ],
        },
        {
          color: "White",
          colorHex: "#F9FAFB",
          code: "WHT",
          stockBySize: { M: 7 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80",
              altText: "Minimalist Chronograph Watch in Silver White",
            },
          ],
        },
      ],
      ["M"],
      180,
      210,
    ),
  },
  {
    _id: "prod-011",
    slug: "commuter-rolltop-backpack",
    name: "Commuter Rolltop Backpack",
    description:
      "Weatherproof recycled canvas pack with padded 16-inch laptop sleeve, magnetic rolltop buckle, and luggage pass-through.",
    brand: "Street Style",
    category: "Accessories",
    gender: "Unisex",
    material: "Polyester",
    fit: "22L Capacity",
    careInstructions: ["Spot clean with mild soap and damp cloth"],
    modelInfo: "Dimensions: 48 x 30 x 15 cm",
    status: "published",
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.7,
    numReviews: 16,
    popularityScore: 86,
    createdAt: "2026-12-02T13:10:00.000Z",
    tags: ["backpack", "travel", "bag", "accessories"],
    variants: createVariants(
      "SS-BPK",
      [
        {
          color: "Green",
          colorHex: "#15803D",
          code: "GRN",
          stockBySize: { L: 9 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=900&q=80",
              altText: "Commuter Rolltop Backpack in Olive Green",
            },
            {
              url: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80",
              altText: "Commuter Rolltop Backpack detail",
            },
          ],
        },
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { L: 6 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80",
              altText: "Commuter Rolltop Backpack in Jet Black",
            },
          ],
        },
      ],
      ["L"],
      145,
      null,
    ),
  },
  {
    _id: "prod-012",
    slug: "cropped-structured-trench",
    name: "Cropped Structured Trench",
    description:
      "Modern cropped trench silhouette in double-faced cotton twill with storm flap, belted cuffs, and horn-style buttons.",
    brand: "Elegant Edge",
    category: "Top Wear",
    gender: "Women",
    material: "Cotton",
    fit: "Relaxed Fit",
    careInstructions: ["Dry clean only"],
    modelInfo: "Model is 5'9\" (175 cm) and wears size S",
    status: "published",
    isNewArrival: false,
    isBestSeller: true,
    rating: 4.9,
    numReviews: 29,
    popularityScore: 95,
    createdAt: "2026-11-18T11:30:00.000Z",
    tags: ["trench", "coat", "outerwear", "women"],
    variants: createVariants(
      "EE-TRN",
      [
        {
          color: "Yellow",
          colorHex: "#CA8A04",
          code: "CAM",
          stockBySize: { S: 5, M: 6, L: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&q=80",
              altText: "Cropped Structured Trench in Warm Camel",
            },
          ],
        },
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 4, M: 5, L: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=900&q=80",
              altText: "Cropped Structured Trench in Black",
            },
          ],
        },
      ],
      ["S", "M", "L"],
      175,
      220,
    ),
  },
  {
    _id: "prod-013",
    slug: "pleated-midi-summer-skirt",
    name: "Pleated Midi Summer Skirt",
    description:
      "Sunburst-pleated midi skirt with a comfortable hidden elastic waistband and airy drape that moves with every step.",
    brand: "Chic Comfort",
    category: "Bottom Wear",
    gender: "Women",
    material: "Polyester",
    fit: "Flowy A-Line",
    careInstructions: ["Machine wash cold in mesh bag", "Hang dry"],
    modelInfo: "Model is 5'8\" (173 cm) and wears size S",
    status: "published",
    isNewArrival: false,
    isBestSeller: false,
    rating: 4.6,
    numReviews: 15,
    popularityScore: 78,
    createdAt: "2026-11-12T10:00:00.000Z",
    tags: ["skirt", "midi", "summer", "women"],
    variants: createVariants(
      "CC-SKT",
      [
        {
          color: "Pink",
          colorHex: "#F472B6",
          code: "PNK",
          stockBySize: { S: 6, M: 7, L: 4 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1544867560-96287521d7b9?w=900&q=80",
              altText: "Pleated Midi Summer Skirt in Blush Pink",
            },
          ],
        },
        {
          color: "Black",
          colorHex: "#111827",
          code: "BLK",
          stockBySize: { S: 8, M: 5, L: 3 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1544867560-96287521d7b9?w=900&q=80",
              altText: "Pleated Midi Summer Skirt in Classic Black",
            },
          ],
        },
      ],
      ["S", "M", "L"],
      70,
      90,
    ),
  },
  {
    _id: "prod-014",
    slug: "merino-crew-knit-sweater",
    name: "Merino Crew Knit Sweater",
    description:
      "Medium-weight 100% Australian merino wool crewneck finished with saddle shoulders for clean layering over Oxford shirts.",
    brand: "Classic Wear",
    category: "Top Wear",
    gender: "Men",
    material: "Wool",
    fit: "Regular Fit",
    careInstructions: ["Hand wash cold", "Reshape and dry flat"],
    modelInfo: "Model is 6'0\" (183 cm) and wears size M",
    status: "published",
    isNewArrival: false,
    isBestSeller: false,
    rating: 4.8,
    numReviews: 20,
    popularityScore: 87,
    createdAt: "2026-11-05T09:00:00.000Z",
    tags: ["sweater", "wool", "knitwear", "men"],
    variants: createVariants(
      "CW-SWT",
      [
        {
          color: "Blue",
          colorHex: "#1E40AF",
          code: "NVY",
          stockBySize: { S: 5, M: 7, L: 5, XL: 3 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
              altText: "Merino Crew Knit Sweater in Deep Navy",
            },
          ],
        },
        {
          color: "Green",
          colorHex: "#166534",
          code: "GRN",
          stockBySize: { S: 3, M: 4, L: 4, XL: 2 },
          images: [
            {
              url: "https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=80",
              altText: "Merino Crew Knit Sweater in Pine Green",
            },
          ],
        },
      ],
      ["S", "M", "L", "XL"],
      115,
      140,
    ),
  },
];
