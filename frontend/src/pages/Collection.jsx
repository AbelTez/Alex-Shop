import { useEffect, useMemo, useRef, useState } from "react";
import { FaFilter } from "react-icons/fa";
import { HiOutlineBellAlert } from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { useParams, useSearchParams } from "react-router-dom";
import SavedSearchesPanel from "../components/Marketplace/SavedSearchesPanel";
import FilterSideBar from "../components/Product/FilterSideBar";
import SortOptions from "../components/Product/SortOptions";
import ProductGrid from "../components/Product/ProductGrid";
import { useMarketplace } from "../context/marketplaceContext";
import { getAttributesForCategory } from "../data/attributeRegistry";
import { getLocationOption } from "../data/locations";
import { getCategoryById } from "../data/taxonomy";
import { useListingsQuery } from "../hooks/queries/useListingsQueries";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { analytics } from "../utils/analytics";
import { getFulfillmentMeta } from "../utils/listingHelpers";
import { readCachedCatalogSnapshot } from "../utils/offlineCache";

const CHIP_CONFIG = [
  { key: "search", label: "Search", multi: false },
  { key: "category", label: "Category", multi: false },
  { key: "gender", label: "Gender", multi: false },
  { key: "color", label: "Color", multi: false },
  { key: "brand", label: "Brand", multi: true },
  { key: "size", label: "Size", multi: true },
  { key: "material", label: "Material", multi: true },
  { key: "minPrice", label: "Min $", multi: false },
  { key: "maxPrice", label: "Max $", multi: false },
];

export default function Collection() {
  const { collection = "all" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedLocation,
    setSelectedLocation,
    isOnline,
    savedSearches,
    totalSavedSearchUnreadCount,
    isSearchSaved,
    saveSearchAlert,
    t,
  } = useMarketplace();
  const sideBarRef = useRef(null);
  const itemsContainerRef = useRef(null);
  const [isSideBarOpen, setIsSideBarOpen] = useState(false);
  const [showWatchlists, setShowWatchlists] = useState(false);

  const searchKey = searchParams.toString();
  const urlLocation = searchParams.get("location");
  const effectiveLocation =
    urlLocation !== null ? urlLocation : selectedLocation;

  const queryParams = useMemo(() => {
    const sp = new URLSearchParams(searchKey);
    const paramsObj = Object.fromEntries(sp);
    const attributes = {};
    for (const [key, val] of sp.entries()) {
      if (key.startsWith("attr_") && val) {
        attributes[key.slice(5)] = val;
      }
    }

    return {
      collection,
      category: paramsObj.category || "",
      fulfillmentType: paramsObj.fulfillmentType || "",
      location:
        effectiveLocation && effectiveLocation !== "all"
          ? effectiveLocation
          : "",
      gender: paramsObj.gender || "",
      color: paramsObj.color || "",
      size: paramsObj.size || "",
      material: paramsObj.material || "",
      brand: paramsObj.brand || "",
      minPrice: paramsObj.minPrice ? Number(paramsObj.minPrice) : 0,
      maxPrice: paramsObj.maxPrice
        ? Number(paramsObj.maxPrice)
        : Number.POSITIVE_INFINITY,
      search: paramsObj.search || "",
      sortBy: paramsObj.sortBy || "",
      page: paramsObj.page ? Number(paramsObj.page) : 1,
      limit: 12,
      includeDrafts: false,
      attributes,
    };
  }, [collection, searchKey, effectiveLocation]);

  const { data, isLoading, error } = useListingsQuery(queryParams, {
    placeholderPrevious: true,
  });

  const resultState = useMemo(
    () => ({
      items: data?.items || [],
      promotedItems: data?.promotedItems || [],
      total: data?.total ?? 0,
      page: data?.page ?? 1,
      totalPages: data?.totalPages ?? 1,
      facets: data?.facets || {},
      error: error ? error.message || "Failed to load collection" : null,
    }),
    [data, error],
  );

  // A boosted listing also matches the organic query, so it would otherwise
  // render twice on the same screen. Hide the duplicate from the grid while
  // leaving `total`, pagination and facet counts untouched — those stay organic
  // so the badge counts remain exact.
  const organicItems = useMemo(() => {
    const promotedIds = new Set(
      resultState.promotedItems.map((item) => item._id),
    );
    if (promotedIds.size === 0) return resultState.items;
    return resultState.items.filter((item) => !promotedIds.has(item._id));
  }, [resultState.items, resultState.promotedItems]);

  const offlineFallbackItems = useMemo(() => {
    if (!resultState.error || isOnline) return [];
    return readCachedCatalogSnapshot();
  }, [resultState.error, isOnline]);

  const toggleSideBar = () => {
    setIsSideBarOpen((prev) => !prev);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sideBarRef.current && !sideBarRef.current.contains(event.target)) {
        setIsSideBarOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!data) return;
    const searchTerm = new URLSearchParams(searchKey).get("search");
    if (searchTerm) {
      analytics.search(searchTerm, data.total);
    }
    analytics.viewItemList(`collection:${collection}`, data.items);
  }, [data, collection, searchKey]);

  const activeSearch = searchParams.get("search") || "";
  const currentSearchSaved = isSearchSaved({
    collection,
    searchKey,
    effectiveLocation,
  });

  const collectionTitle = useMemo(() => {
    if (activeSearch) return `Results for "${activeSearch}"`;
    if (!collection || collection === "all") return "All Marketplace Listings";
    const categoryNode = getCategoryById(collection);
    return categoryNode ? categoryNode.name : collection.replace(/-/g, " ");
  }, [collection, activeSearch]);

  // Search-result pages should not be indexed; collection pages should.
  useDocumentMeta({
    title: collectionTitle.replace(/\b\w/g, (c) => c.toUpperCase()),
    description: activeSearch
      ? `Search results for "${activeSearch}" at Rabbit Store.`
      : `Browse ${collectionTitle} across Ethiopia on Rabbit Marketplace.`,
    noIndex: Boolean(activeSearch),
  });

  const activeChips = useMemo(() => {
    const chips = [];
    if (effectiveLocation && effectiveLocation !== "all") {
      chips.push({
        id: `location-${effectiveLocation}`,
        key: "location",
        value: effectiveLocation,
        multi: false,
        text: `Location: ${getLocationOption(effectiveLocation).label}`,
      });
    }

    const fulfillmentParam = searchParams.get("fulfillmentType");
    if (fulfillmentParam) {
      fulfillmentParam
        .split(",")
        .filter(Boolean)
        .forEach((flow) => {
          chips.push({
            id: `fulfillmentType-${flow}`,
            key: "fulfillmentType",
            value: flow,
            multi: true,
            text: `Flow: ${getFulfillmentMeta(flow).shortLabel}`,
          });
        });
    }

    for (const cfg of CHIP_CONFIG) {
      const raw = searchParams.get(cfg.key);
      if (!raw) continue;
      if (cfg.multi) {
        raw
          .split(",")
          .filter(Boolean)
          .forEach((val) => {
            chips.push({
              id: `${cfg.key}-${val}`,
              key: cfg.key,
              value: val,
              multi: true,
              text: `${cfg.label}: ${val}`,
            });
          });
      } else {
        chips.push({
          id: `${cfg.key}-${raw}`,
          key: cfg.key,
          value: raw,
          multi: false,
          text:
            cfg.key === "minPrice" || cfg.key === "maxPrice"
              ? `${cfg.label}${raw}`
              : `${cfg.label}: ${raw}`,
        });
      }
    }

    const categoryContext =
      searchParams.get("category") || (collection !== "all" ? collection : "");
    const schemaFields = categoryContext
      ? getAttributesForCategory(categoryContext)
      : [];

    for (const [paramKey, paramVal] of searchParams.entries()) {
      if (!paramKey.startsWith("attr_") || !paramVal) continue;
      const attrKey = paramKey.slice(5);
      const fieldMeta = schemaFields.find((f) => f.key === attrKey);
      const label = fieldMeta?.label || attrKey;
      paramVal
        .split(",")
        .filter(Boolean)
        .forEach((val) => {
          const displayVal =
            fieldMeta?.type === "boolean"
              ? val === "true"
                ? "Yes"
                : "No"
              : fieldMeta?.unit
                ? `${val} ${fieldMeta.unit}`
                : val;
          chips.push({
            id: `${paramKey}-${val}`,
            key: paramKey,
            value: val,
            multi: true,
            text: `${label}: ${displayVal}`,
          });
        });
    }

    return chips;
  }, [searchParams, effectiveLocation, collection]);

  const handleRemoveChip = (chip) => {
    if (chip.key === "location") {
      setSelectedLocation("all");
    }
    const nextParams = new URLSearchParams(searchParams);
    if (chip.multi) {
      const remaining = (nextParams.get(chip.key) || "")
        .split(",")
        .filter((item) => item && item !== chip.value);
      if (remaining.length > 0) {
        nextParams.set(chip.key, remaining.join(","));
      } else {
        nextParams.delete(chip.key);
      }
    } else {
      nextParams.delete(chip.key);
    }
    nextParams.delete("page");
    setSearchParams(nextParams);
  };

  const handleResetAll = () => {
    setSelectedLocation("all");
    setSearchParams({});
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(nextPage, resultState.totalPages));
    const nextParams = new URLSearchParams(searchParams);
    if (clamped === 1) {
      nextParams.delete("page");
    } else {
      nextParams.set("page", String(clamped));
    }
    setSearchParams(nextParams);
    if (itemsContainerRef.current && itemsContainerRef.current.scrollTop > 0) {
      itemsContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="flex flex-col lg:h-[calc(100vh-6.5rem)] lg:flex-row lg:overflow-hidden">
      <div className="flex items-center justify-between p-4 lg:hidden">
        <h1 className="text-2xl uppercase">{collectionTitle}</h1>
        <button
          type="button"
          onClick={toggleSideBar}
          className="flex items-center gap-2 rounded border px-3 py-2"
        >
          <FaFilter />
          Filter
        </button>
      </div>

      {isSideBarOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/40 lg:hidden"
          onClick={() => setIsSideBarOpen(false)}
        />
      )}

      <aside
        ref={sideBarRef}
        className={`${isSideBarOpen ? "translate-x-0" : "-translate-x-full"} fixed left-0 top-0 z-[70] h-full w-68 max-w-[85vw] overflow-x-hidden overflow-y-auto bg-white shadow-xl transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:ml-6 lg:h-full lg:w-64 lg:shrink-0 lg:self-start lg:translate-x-0 lg:bg-transparent lg:py-5 lg:shadow-none`}
      >
        <FilterSideBar facets={resultState.facets} collection={collection} />
      </aside>

      <div
        ref={itemsContainerRef}
        className="min-w-0 grow p-4 lg:h-full lg:overflow-y-auto lg:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="hidden text-2xl font-bold uppercase lg:block">
              {collectionTitle}
            </h1>
            {!isLoading && (
              <p className="text-sm text-gray-500">
                {resultState.total}{" "}
                {resultState.total === 1 ? "product" : "products"}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={currentSearchSaved}
              onClick={() => {
                saveSearchAlert({
                  collection,
                  searchKey,
                  effectiveLocation,
                });
                setShowWatchlists(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                currentSearchSaved
                  ? "border-indigo-300 bg-indigo-50 text-indigo-950"
                  : "border-gray-300 bg-white text-slate-800 hover:border-black"
              }`}
            >
              <HiOutlineBellAlert className="h-4 w-4" aria-hidden="true" />
              {currentSearchSaved ? t("alerts.watching") : t("alerts.saveSearch")}
            </button>

            {savedSearches.length > 0 && (
              <button
                type="button"
                aria-expanded={showWatchlists}
                onClick={() => setShowWatchlists((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-black"
              >
                Watchlists ({savedSearches.length})
                {totalSavedSearchUnreadCount > 0 && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {totalSavedSearchUnreadCount}
                  </span>
                )}
              </button>
            )}

            <SortOptions />
          </div>
        </div>

        {showWatchlists && (
          <SavedSearchesPanel
            compact
            onApply={() => setShowWatchlists(false)}
          />
        )}

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                type="button"
                key={chip.id}
                onClick={() => handleRemoveChip(chip)}
                aria-label={`Remove filter ${chip.text}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-800 transition hover:border-black hover:bg-gray-100"
              >
                <span>{chip.text}</span>
                <IoMdClose className="h-3.5 w-3.5 text-gray-500" />
              </button>
            ))}

            <button
              type="button"
              onClick={handleResetAll}
              className="ml-1 text-xs font-semibold text-blue-600 underline hover:text-blue-800"
            >
              Clear all
            </button>
          </div>
        )}

        {resultState.error && offlineFallbackItems.length > 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              Showing cached listings while offline ({offlineFallbackItems.length} saved).
            </div>
            <ProductGrid products={offlineFallbackItems} />
          </div>
        ) : resultState.error ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-center text-sm text-red-600">
            {resultState.error}
          </div>
        ) : !isLoading && resultState.items.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center">
            <p className="text-lg font-semibold text-gray-800">
              No matching products found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Try adjusting or clearing your active filters or search query.
            </p>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="mt-5 rounded-full bg-black px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {!isLoading && resultState.promotedItems.length > 0 && (
              <section
                aria-label="Promoted listings"
                className="mb-7 rounded-2xl border border-amber-200/80 bg-amber-50/25 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950">
                        Promoted
                      </span>
                      <h3 className="text-sm font-bold text-gray-900">
                        Spotlighted in this view
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Sponsored placements matching your active filters. Organic counts and sort below remain exact.
                    </p>
                  </div>
                </div>
                <ProductGrid
                  products={resultState.promotedItems}
                  isPromotedGrid
                />
              </section>
            )}

            <ProductGrid products={organicItems} isLoading={isLoading} />

            {!isLoading && resultState.totalPages > 1 && (
              <nav
                aria-label="Collection pagination"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(resultState.page - 1)}
                  disabled={resultState.page <= 1}
                  className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                {Array.from({ length: resultState.totalPages }).map((_, idx) => {
                  const pageNumber = idx + 1;
                  const isActive = pageNumber === resultState.page;
                  return (
                    <button
                      type="button"
                      key={pageNumber}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => handlePageChange(pageNumber)}
                      className={`h-9 w-9 rounded-lg text-sm font-semibold transition ${
                        isActive
                          ? "bg-black text-white"
                          : "border border-gray-200 text-gray-700 hover:border-black"
                      }`}
                    >
                      {pageNumber}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handlePageChange(resultState.page + 1)}
                  disabled={resultState.page >= resultState.totalPages}
                  className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
