import { createContext, useContext } from "react";
import type { AppLocale, TextDirection } from "../i18n/translations.ts";
import type { CurrencyCode, Listing } from "../types/listing.ts";
import type {
  SavedSearchAlert,
  SavedSearchEvaluation,
} from "../utils/savedSearchHelpers.ts";

export interface MarketplaceContextValue {
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  toggleCurrency: () => void;
  formatPrice: (
    amount: number,
    sourceCurrency?: CurrencyCode,
  ) => string;
  formatDate: (date: Date | string) => string;
  locale: AppLocale;
  localeDir: TextDirection;
  setLocale: (locale: AppLocale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dataSaver: boolean;
  setDataSaver: (enabled: boolean) => void;
  toggleDataSaver: () => void;
  optimizeMediaUrl: (url: string | undefined) => string;
  isOnline: boolean;
  offlineDraftsCount: number;
  refreshOfflineDraftsCount: () => void;
  syncOfflineDraftsNow: () => Promise<number>;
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
  savedSearches: SavedSearchAlert[];
  savedSearchEvaluations: Record<string, SavedSearchEvaluation>;
  totalSavedSearchUnreadCount: number;
  isSearchSaved: (params: {
    collection?: string;
    searchKey?: string;
    effectiveLocation?: string;
  }) => boolean;
  saveSearchAlert: (params: {
    collection?: string;
    searchKey?: string;
    effectiveLocation?: string;
    maxPrice?: number;
  }) => { created: boolean; alert: SavedSearchAlert };
  removeSavedSearchAlert: (alertId: string) => void;
  markSavedSearchSeen: (alertId: string) => void;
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
