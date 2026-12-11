import { createContext, useContext } from "react";
import type { CurrencyCode, Listing } from "../types/listing.ts";

export interface MarketplaceContextValue {
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  toggleCurrency: () => void;
  formatPrice: (
    amount: number,
    sourceCurrency?: CurrencyCode,
  ) => string;
  selectedLocation: string;
  setSelectedLocation: (slug: string) => void;
  compareIds: string[];
  compareListings: Listing[];
  isCompareOpen: boolean;
  openCompare: () => void;
  closeCompare: () => void;
  isInCompare: (listingId: string) => boolean;
  toggleCompare: (listing: Listing) => { added: boolean; reason?: string };
  removeFromCompare: (listingId: string) => void;
  clearCompare: () => void;
}

export const MarketplaceContext =
  createContext<MarketplaceContextValue | null>(null);

export function useMarketplace(): MarketplaceContextValue {
  const context = useContext(MarketplaceContext);
  if (!context) {
    throw new Error("useMarketplace must be used within a MarketplaceProvider");
  }
  return context;
}

export function useCurrency() {
  const { currency, setCurrency, toggleCurrency, formatPrice } =
    useMarketplace();
  return { currency, setCurrency, toggleCurrency, formatPrice };
}
