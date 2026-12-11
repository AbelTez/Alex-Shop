import type { FulfillmentType } from "../types/listing.ts";

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  defaultFulfillmentType: FulfillmentType;
  description: string;
  order: number;
}

export interface CategoryTreeNode extends CategoryNode {
  children: CategoryTreeNode[];
}

/**
 * Multi-level marketplace category taxonomy.
 * Adding a new category only requires inserting a node here and an optional schema in attributeRegistry.ts.
 */
export const CATEGORY_TAXONOMY: readonly CategoryNode[] = [
  {
    id: "fashion",
    name: "Fashion & Apparel",
    slug: "fashion",
    parentId: null,
    defaultFulfillmentType: "buy_now",
    description: "Apparel, essentials, and seasonal wardrobe staples.",
    order: 1,
  },
  {
    id: "top-wear",
    name: "Top Wear",
    slug: "top-wear",
    parentId: "fashion",
    defaultFulfillmentType: "buy_now",
    description: "Jackets, shirts, knitwear, and everyday tops.",
    order: 1,
  },
  {
    id: "bottom-wear",
    name: "Bottom Wear",
    slug: "bottom-wear",
    parentId: "fashion",
    defaultFulfillmentType: "buy_now",
    description: "Trousers, selvedge denim, chinos, and skirts.",
    order: 2,
  },
  {
    id: "accessories",
    name: "Accessories",
    slug: "accessories",
    parentId: "fashion",
    defaultFulfillmentType: "buy_now",
    description: "Bags, scarves, belts, and modular carry goods.",
    order: 3,
  },
  {
    id: "electronics",
    name: "Electronics",
    slug: "electronics",
    parentId: null,
    defaultFulfillmentType: "buy_now",
    description: "Consumer devices, mobile phones, and accessories.",
    order: 2,
  },
  {
    id: "smartphones",
    name: "Smartphones",
    slug: "smartphones",
    parentId: "electronics",
    defaultFulfillmentType: "buy_now",
    description: "Unlocked smartphones with verified specs and warranty.",
    order: 1,
  },
  {
    id: "laptops",
    name: "Laptops & Computers",
    slug: "laptops",
    parentId: "electronics",
    defaultFulfillmentType: "buy_now",
    description: "Workstations, ultrabooks, and desktop computers.",
    order: 2,
  },
  {
    id: "vehicles",
    name: "Vehicles",
    slug: "vehicles",
    parentId: null,
    defaultFulfillmentType: "contact_seller",
    description: "Local buyer-to-seller vehicles with inspection details.",
    order: 3,
  },
  {
    id: "cars",
    name: "Cars",
    slug: "cars",
    parentId: "vehicles",
    defaultFulfillmentType: "contact_seller",
    description: "Sedans, SUVs, crossovers, and city compacts.",
    order: 1,
  },
  {
    id: "motorcycles",
    name: "Motorcycles",
    slug: "motorcycles",
    parentId: "vehicles",
    defaultFulfillmentType: "contact_seller",
    description: "Commuter bikes, scooters, and touring motorcycles.",
    order: 2,
  },
  {
    id: "services",
    name: "Home & Local Services",
    slug: "services",
    parentId: null,
    defaultFulfillmentType: "booking",
    description: "Trusted local trades and bookable specialists.",
    order: 4,
  },
  {
    id: "plumbing",
    name: "Plumbing & Water",
    slug: "plumbing",
    parentId: "services",
    defaultFulfillmentType: "booking",
    description: "Emergency leak repair, fixture installation, and pipework.",
    order: 1,
  },
  {
    id: "electrical",
    name: "Electrical & Solar",
    slug: "electrical",
    parentId: "services",
    defaultFulfillmentType: "booking",
    description: "Panel upgrades, wiring diagnostics, and inverter setup.",
    order: 2,
  },
];

/**
 * Resolves a category node by exact `id`, `slug`, or case-insensitive `name`.
 */
export function getCategoryById(
  idOrSlugOrName: string | undefined | null,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): CategoryNode | undefined {
  const normalized = String(idOrSlugOrName || "").trim().toLowerCase();
  if (!normalized) return undefined;

  return taxonomy.find(
    (node) =>
      node.id.toLowerCase() === normalized ||
      node.slug.toLowerCase() === normalized ||
      node.name.toLowerCase() === normalized,
  );
}

/** Returns top-level categories sorted by display order. */
export function getRootCategories(
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): CategoryNode[] {
  return taxonomy
    .filter((node) => node.parentId === null)
    .sort((a, b) => a.order - b.order);
}

/** Returns immediate child categories for a parent category id. */
export function getChildCategories(
  parentId: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): CategoryNode[] {
  return taxonomy
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

/** Returns all category IDs covered by a category node (self + all nested descendants). */
export function getDescendantCategoryIds(
  categoryIdOrSlug: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): string[] {
  const root = getCategoryById(categoryIdOrSlug, taxonomy);
  if (!root) return [];

  const collected: string[] = [root.id];
  const queue: string[] = [root.id];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const children = taxonomy.filter((node) => node.parentId === currentId);
    for (const child of children) {
      if (!collected.includes(child.id)) {
        collected.push(child.id);
        queue.push(child.id);
      }
    }
  }

  return collected;
}

/** Returns breadcrumb chain from top-level parent down to the given category. */
export function getCategoryBreadcrumbs(
  categoryIdOrSlug: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): CategoryNode[] {
  const target = getCategoryById(categoryIdOrSlug, taxonomy);
  if (!target) return [];

  const chain: CategoryNode[] = [];
  const visited = new Set<string>();
  let current: CategoryNode | undefined = target;

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId
      ? taxonomy.find((node) => node.id === current!.parentId)
      : undefined;
  }

  return chain;
}

/** Builds a nested tree of categories from the flat taxonomy list. */
export function getCategoryTree(
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
): CategoryTreeNode[] {
  const buildChildren = (parentId: string | null): CategoryTreeNode[] =>
    taxonomy
      .filter((node) => node.parentId === parentId)
      .sort((a, b) => a.order - b.order)
      .map((node) => ({
        ...node,
        children: buildChildren(node.id),
      }));

  return buildChildren(null);
}
