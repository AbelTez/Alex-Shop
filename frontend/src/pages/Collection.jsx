import { useEffect, useMemo, useRef, useState } from "react";
import { FaFilter } from "react-icons/fa";
import { IoMdClose } from "react-icons/io";
import { useParams, useSearchParams } from "react-router-dom";
import {
  API_STORAGE_KEYS,
  STORAGE_SYNC_EVENT,
} from "../api/mockClient";
import * as productsApi from "../api/productsApi";
import FilterSideBar from "../components/Product/FilterSideBar";
import SortOptions from "../components/Product/SortOptions";
import ProductGrid from "../components/Product/ProductGrid";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { analytics } from "../utils/analytics";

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
  const sideBarRef = useRef(null);
  const [isSideBarOpen, setIsSideBarOpen] = useState(false);

  const searchKey = searchParams.toString();
  const queryKey = `${collection}?${searchKey}`;

  const [resultState, setResultState] = useState({
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    facets: {},
    loadedKey: "",
    error: null,
  });

  const isLoading = resultState.loadedKey !== queryKey;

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
    let active = true;
    const controller = new AbortController();

    const runQuery = (delayMs, signal) => {
      const paramsObj = Object.fromEntries(new URLSearchParams(searchKey));
      return productsApi.getProducts(
        {
          collection,
          category: paramsObj.category || "",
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
        },
        { delayMs, signal },
      );
    };

    const handleSuccess = (data) => {
      if (!active) return;
      setResultState({
        items: data.items,
        total: data.total,
        page: data.page,
        totalPages: data.totalPages,
        facets: data.facets,
        loadedKey: queryKey,
        error: null,
      });

      const searchTerm = new URLSearchParams(searchKey).get("search");
      if (searchTerm) {
        analytics.search(searchTerm, data.total);
      }
      analytics.viewItemList(`collection:${collection}`, data.items);
    };

    const handleError = (err) => {
      if (!active || err?.name === "AbortError") return;
      setResultState((prev) => ({
        ...prev,
        loadedKey: queryKey,
        error: err?.message || "Failed to load collection",
      }));
    };

    runQuery(200, controller.signal).then(handleSuccess).catch(handleError);

    const handleSync = () => {
      runQuery(0).then(handleSuccess).catch(handleError);
    };

    const handleCrossTabSync = (event) => {
      if (event.key === API_STORAGE_KEYS.PRODUCTS) handleSync();
    };
    const handleInTabSync = (event) => {
      if (event.detail?.key === API_STORAGE_KEYS.PRODUCTS) handleSync();
    };

    window.addEventListener("storage", handleCrossTabSync);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTabSync);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleCrossTabSync);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTabSync);
    };
  }, [collection, searchKey, queryKey]);

  const activeSearch = searchParams.get("search") || "";

  const collectionTitle = useMemo(() => {
    if (activeSearch) return `Results for "${activeSearch}"`;
    if (!collection || collection === "all") return "All Collections";
    return collection.replace(/-/g, " ");
  }, [collection, activeSearch]);

  // Search-result pages should not be indexed; collection pages should.
  useDocumentMeta({
    title: collectionTitle.replace(/\b\w/g, (c) => c.toUpperCase()),
    description: activeSearch
      ? `Search results for "${activeSearch}" at Rabbit Store.`
      : `Shop the ${collectionTitle} edit at Rabbit Store. Free standard shipping on domestic orders over $100.`,
    noIndex: Boolean(activeSearch),
  });

  const activeChips = useMemo(() => {
    const chips = [];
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
    return chips;
  }, [searchParams]);

  const handleRemoveChip = (chip) => {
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex flex-col lg:flex-row">
      <div className="flex items-center justify-between p-4 lg:hidden">
        <h2 className="text-2xl uppercase">{collectionTitle}</h2>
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
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setIsSideBarOpen(false)}
        />
      )}

      <aside
        ref={sideBarRef}
        className={`${isSideBarOpen ? "translate-x-0" : "-translate-x-full"} fixed left-0 top-0 z-50 h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-xl transition-transform duration-300 lg:static lg:z-auto lg:h-auto lg:w-auto lg:max-w-sm lg:translate-x-0 lg:shadow-none`}
      >
        <FilterSideBar facets={resultState.facets} />
      </aside>

      <div className="grow p-4 lg:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="hidden text-2xl font-bold uppercase lg:block">
              {collectionTitle}
            </h2>
            {!isLoading && (
              <p className="text-sm text-gray-500">
                {resultState.total}{" "}
                {resultState.total === 1 ? "product" : "products"}
              </p>
            )}
          </div>
          <SortOptions />
        </div>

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

        {resultState.error ? (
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
            <ProductGrid products={resultState.items} isLoading={isLoading} />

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
