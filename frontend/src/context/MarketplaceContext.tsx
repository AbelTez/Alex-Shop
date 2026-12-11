import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { createListing } from "../api/listingsApi.ts";
import { getLocationOption } from "../data/locations.ts";
import {
  getLocaleDirection,
  translate,
  type AppLocale,
} from "../i18n/translations.ts";
import type { CurrencyCode, Listing } from "../types/listing.ts";
import { formatMoney } from "../utils/currencyHelpers.ts";
import { formatMarketplaceDate } from "../utils/ethiopianDate.ts";
import {
  cacheCatalogSnapshot,
  flushOfflineDraftQueue,
  optimizeImageUrl,
  readOfflineDraftQueue,
} from "../utils/offlineCache.ts";
import { MarketplaceContext } from "./marketplaceContext.ts";
import { useProducts } from "./productContext.ts";

const MARKETPLACE_PREFS_KEY = "rabbit_client_marketplace_prefs_v1";
const MAX_COMPARE_ITEMS = 3;

interface StoredPrefs {
  currency: CurrencyCode;
  locale: AppLocale;
  dataSaver: boolean;
  selectedLocation: string;
  compareIds: string[];
}

function readPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(MARKETPLACE_PREFS_KEY);
    if (!raw) {
      return {
        currency: "USD",
        locale: "en",
        dataSaver: false,
        selectedLocation: "all",
        compareIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      currency: parsed.currency === "ETB" ? "ETB" : "USD",
      locale: parsed.locale === "am" ? "am" : "en",
      dataSaver: Boolean(parsed.dataSaver),
      selectedLocation: getLocationOption(parsed.selectedLocation).slug,
      compareIds: Array.isArray(parsed.compareIds)
        ? parsed.compareIds
            .filter((id): id is string => typeof id === "string")
            .slice(0, MAX_COMPARE_ITEMS)
        : [],
    };
  } catch {
    return {
      currency: "USD",
      locale: "en",
      dataSaver: false,
      selectedLocation: "all",
      compareIds: [],
    };
  }
}

function writePrefs(prefs: StoredPrefs): void {
  try {
    window.localStorage.setItem(MARKETPLACE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors in restricted environments.
  }
}

/**
 * Manages client-owned marketplace preferences: display currency (`USD` / `ETB`),
 * Amharic/English locale + Ethiopian Calendar formatting, low-bandwidth Data Saver mode,
 * Ethiopian location filter, comparison drawer, and offline draft sync status.
 */
export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const { publishedListings } = useProducts();
  const [prefs, setPrefs] = useState<StoredPrefs>(readPrefs);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [cachedCompareMap, setCachedCompareMap] = useState<
    Record<string, Listing>
  >({});
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [offlineDraftsCount, setOfflineDraftsCount] = useState(
    () => readOfflineDraftQueue().length,
  );

  const refreshOfflineDraftsCount = useCallback(() => {
    setOfflineDraftsCount(readOfflineDraftQueue().length);
  }, []);

  const syncOfflineDraftsNow = useCallback(async () => {
    const { syncedCount } = await flushOfflineDraftQueue((payload) =>
      createListing(payload),
    );
    refreshOfflineDraftsCount();
    if (syncedCount > 0) {
      toast.success(
        `Background sync uploaded ${syncedCount} queued offline draft(s).`,
      );
    }
    return syncedCount;
  }, [refreshOfflineDraftsCount]);

  useEffect(() => {
    writePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = prefs.locale;
    document.documentElement.dir = getLocaleDirection(prefs.locale);
    document.documentElement.dataset.dataSaver = prefs.dataSaver
      ? "true"
      : "false";
  }, [prefs.locale, prefs.dataSaver]);

  useEffect(() => {
    if (publishedListings.length > 0) {
      void cacheCatalogSnapshot(publishedListings);
    }
  }, [publishedListings]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === MARKETPLACE_PREFS_KEY) {
        setPrefs(readPrefs());
      }
    };
    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineDraftsNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncOfflineDraftsNow]);

  const setCurrency = useCallback((currency: CurrencyCode) => {
    setPrefs((prev) => ({
      ...prev,
      currency: currency === "ETB" ? "ETB" : "USD",
    }));
  }, []);

  const toggleCurrency = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      currency: prev.currency === "USD" ? "ETB" : "USD",
    }));
  }, []);

  const setLocale = useCallback((locale: AppLocale) => {
    setPrefs((prev) => ({
      ...prev,
      locale: locale === "am" ? "am" : "en",
    }));
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      translate(prefs.locale, key, vars),
    [prefs.locale],
  );

  const formatDate = useCallback(
    (date: Date | string) => formatMarketplaceDate(date, prefs.locale),
    [prefs.locale],
  );

  const setDataSaver = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, dataSaver: Boolean(enabled) }));
  }, []);

  const toggleDataSaver = useCallback(() => {
    setPrefs((prev) => ({ ...prev, dataSaver: !prev.dataSaver }));
  }, []);

  const optimizeMediaUrl = useCallback(
    (url: string | undefined) => optimizeImageUrl(url, prefs.dataSaver),
    [prefs.dataSaver],
  );

  const formatPrice = useCallback(
    (amount: number, sourceCurrency: CurrencyCode = "USD") =>
      formatMoney(amount, prefs.currency, sourceCurrency),
    [prefs.currency],
  );

  const setSelectedLocation = useCallback((slug: string) => {
    const normalized = getLocationOption(slug).slug;
    setPrefs((prev) => ({ ...prev, selectedLocation: normalized }));
  }, []);

  const openCompare = useCallback(() => setIsCompareOpen(true), []);
  const closeCompare = useCallback(() => setIsCompareOpen(false), []);

  const compareListings = useMemo(
    () =>
      prefs.compareIds
        .map(
          (id) =>
            publishedListings.find((item) => item._id === id) ||
            cachedCompareMap[id],
        )
        .filter((item): item is Listing => Boolean(item)),
    [prefs.compareIds, publishedListings, cachedCompareMap],
  );

  const isInCompare = useCallback(
    (listingId: string) => prefs.compareIds.includes(listingId),
    [prefs.compareIds],
  );

  const toggleCompare = useCallback(
    (listing: Listing): { added: boolean; reason?: string } => {
      if (listing.fulfillmentType === "booking") {
        toast.info("Comparison currently supports physical goods only.");
        return { added: false, reason: "BOOKING_NOT_COMPARABLE" };
      }

      if (prefs.compareIds.includes(listing._id)) {
        setPrefs((prev) => ({
          ...prev,
          compareIds: prev.compareIds.filter((id) => id !== listing._id),
        }));
        return { added: false };
      }

      if (prefs.compareIds.length >= MAX_COMPARE_ITEMS) {
        toast.error("You can compare up to 3 goods at a time.");
        return { added: false, reason: "MAX_REACHED" };
      }

      setCachedCompareMap((prev) => ({ ...prev, [listing._id]: listing }));
      setPrefs((prev) => ({
        ...prev,
        compareIds: [...prev.compareIds, listing._id],
      }));
      toast.success(
        `${listing.name} added to compare (${prefs.compareIds.length + 1}/3).`,
      );
      return { added: true };
    },
    [prefs.compareIds],
  );

  const removeFromCompare = useCallback((listingId: string) => {
    setPrefs((prev) => ({
      ...prev,
      compareIds: prev.compareIds.filter((id) => id !== listingId),
    }));
  }, []);

  const clearCompare = useCallback(() => {
    setPrefs((prev) => ({ ...prev, compareIds: [] }));
    setIsCompareOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      currency: prefs.currency,
      setCurrency,
      toggleCurrency,
      formatPrice,
      formatDate,
      locale: prefs.locale,
      localeDir: getLocaleDirection(prefs.locale),
      setLocale,
      t,
      dataSaver: prefs.dataSaver,
      setDataSaver,
      toggleDataSaver,
      optimizeMediaUrl,
      isOnline,
      offlineDraftsCount,
      refreshOfflineDraftsCount,
      syncOfflineDraftsNow,
      selectedLocation: prefs.selectedLocation,
      setSelectedLocation,
      compareIds: prefs.compareIds,
      compareListings,
      isCompareOpen,
      openCompare,
      closeCompare,
      isInCompare,
      toggleCompare,
      removeFromCompare,
      clearCompare,
    }),
    [
      prefs,
      setCurrency,
      toggleCurrency,
      formatPrice,
      formatDate,
      setLocale,
      t,
      setDataSaver,
      toggleDataSaver,
      optimizeMediaUrl,
      isOnline,
      offlineDraftsCount,
      refreshOfflineDraftsCount,
      syncOfflineDraftsNow,
      setSelectedLocation,
      compareListings,
      isCompareOpen,
      openCompare,
      closeCompare,
      isInCompare,
      toggleCompare,
      removeFromCompare,
      clearCompare,
    ],
  );

  return (
    <MarketplaceContext.Provider value={value}>
      {children}
    </MarketplaceContext.Provider>
  );
}
