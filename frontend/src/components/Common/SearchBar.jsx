import { useEffect, useRef, useState } from "react";
import { HiMagnifyingGlass, HiMiniXMark } from "react-icons/hi2";
import { Link, useNavigate } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext";
import { useListingsQuery } from "../../hooks/queries/useListingsQueries";
import {
  getProductDisplayImages,
  getProductPriceRange,
} from "../../utils/productHelpers";

/**
 * Always-visible inline marketplace search bar with debounced instant
 * suggestions anchored directly under the input for both mobile and desktop.
 */
export default function SearchBar({ compact = false }) {
  const navigate = useNavigate();
  const { formatPrice, selectedLocation } = useMarketplace();
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const trimmed = searchTerm.trim();

  useEffect(() => {
    if (!showSuggestions || trimmed.length < 2) return undefined;
    const timer = window.setTimeout(() => {
      setDebouncedTerm(trimmed);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [showSuggestions, trimmed]);

  useEffect(() => {
    if (!showSuggestions) return undefined;
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showSuggestions]);

  const activeQueryTerm =
    trimmed.length >= 2 && debouncedTerm === trimmed ? debouncedTerm : "";
  const searchQuery = useListingsQuery(
    { search: activeQueryTerm, limit: 5, includeDrafts: false },
    { enabled: showSuggestions && activeQueryTerm.length >= 2 },
  );

  const isFetching =
    showSuggestions &&
    trimmed.length >= 2 &&
    (debouncedTerm !== trimmed || searchQuery.isFetching);

  const visibleSuggestions =
    activeQueryTerm.length >= 2 ? searchQuery.data?.items || [] : [];

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setShowSuggestions(false);
    const params = new URLSearchParams();
    if (trimmed) params.set("search", trimmed);
    if (selectedLocation && selectedLocation !== "all") {
      params.set("location", selectedLocation);
    }
    const qs = params.toString();
    navigate(qs ? `/collections/all?${qs}` : "/collections/all");
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSearchSubmit} className="relative flex items-center">
        <HiMagnifyingGlass
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          ref={inputRef}
          type="text"
          placeholder={
            compact
              ? "Search phones, cars, plumbers..."
              : "Search phones, cars, plumbers, apparel..."
          }
          aria-label="Search products"
          value={searchTerm}
          onFocus={() => setShowSuggestions(true)}
          onChange={(event) => {
            setSearchTerm(event.target.value);
            if (!showSuggestions) setShowSuggestions(true);
          }}
          className={`w-full rounded-full border border-slate-200 bg-slate-100/80 pl-9 text-sm text-slate-900 placeholder:text-slate-500 transition focus:border-black focus:bg-white focus:outline-none ${
            compact ? "h-9 pr-14" : "h-10 pr-20"
          }`}
        />

        {searchTerm && (
          <button
            type="button"
            aria-label="Clear search text"
            onClick={() => {
              setSearchTerm("");
              setDebouncedTerm("");
              inputRef.current?.focus();
            }}
            className="absolute right-10 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:text-black"
          >
            <HiMiniXMark className="h-4 w-4" />
          </button>
        )}

        <button
          type="submit"
          aria-label="Submit search"
          className={`absolute right-1 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-rabbit-red ${
            compact ? "h-7 w-7" : "h-8 w-8"
          }`}
        >
          <HiMagnifyingGlass className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Instant Search Dropdown */}
      {showSuggestions && trimmed.length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl">
          {isFetching ? (
            <p className="px-4 py-3 text-sm text-gray-500">Searching catalog...</p>
          ) : visibleSuggestions.length === 0 ? (
            <p className="px-4 py-3 text-sm text-gray-500">
              No matching listings found for &ldquo;{trimmed}&rdquo;.
            </p>
          ) : (
            <div>
              <ul className="divide-y divide-gray-100">
                {visibleSuggestions.map((product) => {
                  const cover = getProductDisplayImages(product)[0];
                  const { price } = getProductPriceRange(product);
                  return (
                    <li key={product._id}>
                      <Link
                        to={`/product/${product._id}`}
                        onClick={() => setShowSuggestions(false)}
                        className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-gray-50"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          src={cover.url}
                          alt={cover.altText || product.name}
                          className="h-11 w-10 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {product.name}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {product.brand} · {product.category}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-gray-900">
                          {formatPrice(price, product.currency || "USD")}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={handleSearchSubmit}
                className="w-full border-t border-gray-100 bg-gray-50 px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-gray-800 transition hover:bg-gray-100"
              >
                View all {searchQuery.data?.total ?? 0} results for &ldquo;{trimmed}
                &rdquo;
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
