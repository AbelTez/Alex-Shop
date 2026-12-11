import { createContext, useContext } from "react";
import type { Listing } from "../types/listing.ts";

export interface ProductContextValue {
  listings: Listing[];
  publishedListings: Listing[];
  products: Listing[];
  publishedProducts: Listing[];
  isLoading: boolean;
  error: string | null;
  refreshListings: () => Promise<void>;
  refreshProducts: () => Promise<void>;
  getListingById: (
    idOrSlug: string,
    options?: { includeDrafts?: boolean },
  ) => Listing | null;
  getProductById: (
    idOrSlug: string,
    options?: { includeDrafts?: boolean },
  ) => Listing | null;
  createListing: (payload: Record<string, unknown>) => Promise<Listing>;
  createProduct: (payload: Record<string, unknown>) => Promise<Listing>;
  updateListing: (
    id: string,
    updates: Record<string, unknown>,
  ) => Promise<Listing>;
  updateProduct: (
    id: string,
    updates: Record<string, unknown>,
  ) => Promise<Listing>;
  deleteListing: (id: string) => Promise<{ deletedId: string }>;
  deleteProduct: (id: string) => Promise<{ deletedId: string }>;
  adjustVariantStock: (
    id: string,
    sku: string,
    delta: number,
    reason?: string,
  ) => Promise<Listing>;
}

export const ProductContext = createContext<ProductContextValue | null>(null);

export function useProducts(): ProductContextValue {
  const context = useContext(ProductContext);
  if (!context) {
    throw new Error("useProducts must be used within a ProductProvider");
  }
  return context;
}

export const useListings = useProducts;
