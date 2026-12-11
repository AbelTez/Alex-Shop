import { useEffect, useRef, useState } from "react";
import { HiMagnifyingGlass, HiMiniXMark } from "react-icons/hi2";
import { Link, useNavigate } from "react-router-dom";
import * as productsApi from "../../api/productsApi";
import {
  getProductDisplayImages,
  getProductPriceRange,
} from "../../utils/productHelpers";

export default function SearchBar() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [searchResult, setSearchResult] = useState({
    query: "",
    items: [],
    total: 0,
  });

  const trimmed = searchTerm.trim();
  const isFetching =
    isOpen && trimmed.length >= 2 && searchResult.query !== trimmed;

  const handleOpen = () => {
    setIsOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || trimmed.length < 2) return undefined;

    let active = true;
    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      productsApi
        .getProducts(
          { search: trimmed, limit: 5, includeDrafts: false },
          { delayMs: 120, signal: controller.signal },
        )
        .then((res) => {
          if (!active) return;
          setSearchResult({
            query: trimmed,
            items: res.items,
            total: res.total,
          });
        })
        .catch((err) => {
          if (err?.name === "AbortError") return;
        });
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, trimmed]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setIsOpen(false);
    if (trimmed) {
      navigate(`/collections/all?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/collections/all");
    }
  };

  const visibleSuggestions =
    trimmed.length >= 2 && searchResult.query === trimmed
      ? searchResult.items
      : [];

  return (
    <div
      className={`transition-all duration-300 ${
        isOpen
          ? "fixed left-0 top-0 z-50 w-full bg-white px-4 py-6 shadow-lg"
          : "relative"
      }`}
    >
      {isOpen ? (
        <div className="mx-auto max-w-3xl">
          <form
            onSubmit={handleSearchSubmit}
            className="relative flex items-center justify-center"
          >
            <div className="relative w-full">
              <input
                ref={inputRef}
                type="text"
                placeholder="Search jackets, jeans, brands..."
                aria-label="Search products"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="w-full rounded-full border border-gray-200 bg-gray-100 py-3 pl-5 pr-20 text-sm focus:border-black focus:bg-white focus:outline-none"
              />

              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search text"
                  onClick={() => {
                    setSearchTerm("");
                    inputRef.current?.focus();
                  }}
                  className="absolute right-11 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400 hover:text-black"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                aria-label="Submit search"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-black"
              >
                <HiMagnifyingGlass className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              aria-label="Close search bar"
              onClick={handleClose}
              className="ml-4 text-gray-500 transition hover:text-black"
            >
              <HiMiniXMark className="h-7 w-7" />
            </button>
          </form>

          {/* Instant Search Dropdown */}
          {trimmed.length >= 2 && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl">
              {isFetching ? (
                <p className="px-5 py-4 text-sm text-gray-500">
                  Searching catalog...
                </p>
              ) : visibleSuggestions.length === 0 ? (
                <p className="px-5 py-4 text-sm text-gray-500">
                  No matching products found for &ldquo;{trimmed}&rdquo;.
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
                            onClick={handleClose}
                            className="flex items-center gap-4 px-4 py-3 transition hover:bg-gray-50"
                          >
                            <img
                              loading="lazy"
                              decoding="async"
                              src={cover.url}
                              alt={cover.altText || product.name}
                              className="h-12 w-10 rounded-lg object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-gray-900">
                                {product.name}
                              </p>
                              <p className="text-xs text-gray-500">
                                {product.brand} · {product.category}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-gray-900">
                              ${price.toFixed(2)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>

                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="w-full border-t border-gray-100 bg-gray-50 px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-gray-800 transition hover:bg-gray-100"
                  >
                    View all {searchResult.total} results for &ldquo;{trimmed}
                    &rdquo;
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          aria-label="Open product search"
          onClick={handleOpen}
          className="text-gray-700 transition hover:text-black"
        >
          <HiMagnifyingGlass className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
