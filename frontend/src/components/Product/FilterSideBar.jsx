import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

const DEFAULT_CATEGORIES = ["Top Wear", "Bottom Wear", "Accessories"];
const DEFAULT_GENDERS = ["Men", "Women"];
const COLOR_HEX_MAP = {
  Black: "#111827",
  White: "#F9FAFB",
  Red: "#DC2626",
  Blue: "#1D4ED8",
  Green: "#15803D",
  Yellow: "#EAB308",
  Pink: "#EC4899",
  Purple: "#7C3AED",
  Navy: "#1E3A8A",
  Gray: "#6B7280",
  Beige: "#D6C7B2",
  Olive: "#4D7C0F",
};
const DEFAULT_COLORS = ["Black", "White", "Red", "Blue", "Green", "Yellow", "Pink", "Purple"];
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL"];
const DEFAULT_SIZES = ["S", "M", "L", "XL", "XXL"];
const DEFAULT_MATERIALS = ["Cotton", "Polyester", "Wool"];
const DEFAULT_BRANDS = [
  "Urban Threads",
  "Modern Fit",
  "Street Style",
  "Classic Wear",
  "Beach Breeze",
  "Elegant Edge",
  "Sporty Vibes",
  "Denim Co",
  "Chic Comfort",
  "Bold Basics",
];
const MAX_PRICE_CEILING = 500;

const isSameOption = (a, b) =>
  String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

const includesOption = (list, target) =>
  Array.isArray(list) && list.some((item) => isSameOption(item, target));

function mergeDynamicOptions(facetMap, fallbackOptions, selectedValues = []) {
  const facetKeys = facetMap ? Object.keys(facetMap) : [];
  const base = facetKeys.length > 0 ? facetKeys : fallbackOptions;
  const merged = [...base];

  for (const selected of selectedValues) {
    if (selected && !merged.some((item) => isSameOption(item, selected))) {
      merged.push(selected);
    }
  }
  return merged;
}

export default function FilterSideBar({ facets = {} }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draftMaxPrice, setDraftMaxPrice] = useState(null);
  const priceTimerRef = useRef(null);

  const hasFacetData = Object.keys(facets).length > 0;

  const filters = useMemo(() => {
    const rawMin = Number(searchParams.get("minPrice"));
    const rawMax = Number(searchParams.get("maxPrice"));

    return {
      category: searchParams.get("category") || "",
      gender: searchParams.get("gender") || "",
      color: searchParams.get("color") || "",
      size: searchParams.get("size")
        ? searchParams.get("size").split(",").filter(Boolean)
        : [],
      material: searchParams.get("material")
        ? searchParams.get("material").split(",").filter(Boolean)
        : [],
      brand: searchParams.get("brand")
        ? searchParams.get("brand").split(",").filter(Boolean)
        : [],
      minPrice: Number.isFinite(rawMin) && rawMin > 0 ? rawMin : 0,
      maxPrice:
        Number.isFinite(rawMax) && rawMax > 0 ? rawMax : MAX_PRICE_CEILING,
    };
  }, [searchParams]);

  const categories = useMemo(
    () =>
      mergeDynamicOptions(
        facets.category,
        DEFAULT_CATEGORIES,
        filters.category ? [filters.category] : [],
      ),
    [facets.category, filters.category],
  );

  const genders = useMemo(
    () =>
      mergeDynamicOptions(
        facets.gender,
        DEFAULT_GENDERS,
        filters.gender ? [filters.gender] : [],
      ),
    [facets.gender, filters.gender],
  );

  const colors = useMemo(
    () =>
      mergeDynamicOptions(
        facets.color,
        DEFAULT_COLORS,
        filters.color ? [filters.color] : [],
      ).map((name) => ({
        name,
        hex: COLOR_HEX_MAP[name] || name.toLowerCase(),
      })),
    [facets.color, filters.color],
  );

  const sizes = useMemo(
    () =>
      mergeDynamicOptions(facets.size, DEFAULT_SIZES, filters.size).sort(
        (a, b) => {
          const idxA = SIZE_ORDER.indexOf(a.toUpperCase());
          const idxB = SIZE_ORDER.indexOf(b.toUpperCase());
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          return a.localeCompare(b);
        },
      ),
    [facets.size, filters.size],
  );

  const brands = useMemo(
    () =>
      mergeDynamicOptions(facets.brand, DEFAULT_BRANDS, filters.brand).sort(
        (a, b) => a.localeCompare(b),
      ),
    [facets.brand, filters.brand],
  );

  const materials = useMemo(
    () =>
      mergeDynamicOptions(
        facets.material,
        DEFAULT_MATERIALS,
        filters.material,
      ).sort((a, b) => a.localeCompare(b)),
    [facets.material, filters.material],
  );

  useEffect(() => {
    return () => {
      if (priceTimerRef.current) {
        window.clearTimeout(priceTimerRef.current);
      }
    };
  }, []);

  const commitParams = (mutator) => {
    const updated = new URLSearchParams(searchParams);
    mutator(updated);
    updated.delete("page");
    setSearchParams(updated);
  };

  const handleSingleToggle = (name, value) => {
    commitParams((updated) => {
      if (isSameOption(filters[name], value)) {
        updated.delete(name);
      } else if (value) {
        updated.set(name, value);
      } else {
        updated.delete(name);
      }
    });
  };

  const handleCheckboxChange = (name, value, checked) => {
    const current = filters[name] || [];
    const next = checked
      ? includesOption(current, value)
        ? current
        : [...current, value]
      : current.filter((item) => !isSameOption(item, value));

    commitParams((updated) => {
      if (next.length > 0) {
        updated.set(name, next.join(","));
      } else {
        updated.delete(name);
      }
    });
  };

  const handlePriceSliderChange = (event) => {
    const nextMax = Number(event.target.value);
    setDraftMaxPrice(nextMax);

    if (priceTimerRef.current) {
      window.clearTimeout(priceTimerRef.current);
    }

    priceTimerRef.current = window.setTimeout(() => {
      commitParams((updated) => {
        if (nextMax >= MAX_PRICE_CEILING) {
          updated.delete("maxPrice");
        } else {
          updated.set("maxPrice", String(nextMax));
        }
      });
      setDraftMaxPrice(null);
    }, 150);
  };

  const handleMinPriceChange = (event) => {
    const val = Math.max(
      0,
      Math.min(Number(event.target.value) || 0, filters.maxPrice),
    );
    commitParams((updated) => {
      if (val <= 0) {
        updated.delete("minPrice");
      } else {
        updated.set("minPrice", String(val));
      }
    });
  };

  const handleClearFilters = () => {
    if (priceTimerRef.current) {
      window.clearTimeout(priceTimerRef.current);
    }
    setDraftMaxPrice(null);
    commitParams((updated) => {
      [
        "category",
        "gender",
        "color",
        "size",
        "material",
        "brand",
        "minPrice",
        "maxPrice",
      ].forEach((key) => updated.delete(key));
    });
  };

  const getCount = (dimension, option) => facets?.[dimension]?.[option] ?? 0;
  const displayedMaxPrice =
    draftMaxPrice !== null ? draftMaxPrice : filters.maxPrice;

  const hasActiveFacetFilters =
    Boolean(filters.category) ||
    Boolean(filters.gender) ||
    Boolean(filters.color) ||
    filters.size.length > 0 ||
    filters.material.length > 0 ||
    filters.brand.length > 0 ||
    filters.minPrice > 0 ||
    filters.maxPrice < MAX_PRICE_CEILING;

  return (
    <div className="w-full space-y-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:w-72">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <h3 className="text-lg font-bold tracking-tight text-gray-900">
          Filters
        </h3>
        {hasActiveFacetFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="border-b border-gray-100 pb-5">
        <p className="mb-3 block text-sm font-semibold text-gray-800">
          Category
        </p>
        <div className="space-y-2">
          {categories.map((cat) => {
            const count = getCount("category", cat);
            const isSelected = isSameOption(filters.category, cat);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <button
                type="button"
                key={cat}
                disabled={isDisabled}
                onClick={() => handleSingleToggle("category", cat)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                  isSelected
                    ? "bg-black font-semibold text-white"
                    : isDisabled
                      ? "cursor-not-allowed text-gray-300"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <span>{cat}</span>
                {hasFacetData && (
                  <span
                    className={`text-xs ${
                      isSelected ? "text-gray-300" : "text-gray-400"
                    }`}
                  >
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Gender Filter */}
      <div className="border-b border-gray-100 pb-5">
        <p className="mb-3 block text-sm font-semibold text-gray-800">Gender</p>
        <div className="grid grid-cols-2 gap-2">
          {genders.map((gender) => {
            const count = getCount("gender", gender);
            const isSelected = isSameOption(filters.gender, gender);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <button
                type="button"
                key={gender}
                disabled={isDisabled}
                onClick={() => handleSingleToggle("gender", gender)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all duration-200 ${
                  isSelected
                    ? "border-black bg-black font-semibold text-white"
                    : isDisabled
                      ? "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-300"
                      : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <span>{gender}</span>
                {hasFacetData && (
                  <span
                    className={`text-xs ${
                      isSelected ? "text-gray-300" : "text-gray-400"
                    }`}
                  >
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Filter */}
      <div className="border-b border-gray-100 pb-5">
        <p className="mb-3 block text-sm font-semibold text-gray-800">Color</p>
        <div className="flex flex-wrap gap-2.5">
          {colors.map(({ name, hex }) => {
            const count = getCount("color", name);
            const isSelected = isSameOption(filters.color, name);
            const isDisabled = hasFacetData && count === 0 && !isSelected;
            const isWhite = name.toLowerCase() === "white";

            return (
              <button
                type="button"
                key={name}
                disabled={isDisabled}
                title={hasFacetData ? `${name} (${count})` : name}
                aria-label={`${name}${hasFacetData ? ` (${count} items)` : ""}`}
                onClick={() => handleSingleToggle("color", name)}
                className={`relative h-7 w-7 rounded-full border transition-transform duration-150 focus:outline-none ${
                  isSelected
                    ? "scale-105 ring-2 ring-black ring-offset-2"
                    : isDisabled
                      ? "cursor-not-allowed opacity-25"
                      : "cursor-pointer hover:scale-110"
                } ${isWhite ? "border-gray-300" : "border-transparent"}`}
                style={{ backgroundColor: hex }}
              >
                {isSelected && (
                  <span
                    className={`absolute inset-0 flex items-center justify-center text-xs font-bold ${
                      isWhite ? "text-gray-800" : "text-white"
                    }`}
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand Filter */}
      <div className="max-h-52 overflow-y-auto border-b border-gray-100 pb-5 pr-1">
        <p className="mb-3 block text-sm font-semibold text-gray-800">Brand</p>
        <div className="space-y-2.5">
          {brands.map((brand) => {
            const count = getCount("brand", brand);
            const isSelected = includesOption(filters.brand, brand);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <label
                key={brand}
                className={`flex items-center justify-between text-sm transition ${
                  isDisabled
                    ? "cursor-not-allowed text-gray-300"
                    : "cursor-pointer text-gray-600 hover:text-gray-900"
                }`}
              >
                <span className="flex items-center">
                  <input
                    type="checkbox"
                    name="brand"
                    value={brand}
                    disabled={isDisabled}
                    checked={isSelected}
                    onChange={(event) =>
                      handleCheckboxChange("brand", brand, event.target.checked)
                    }
                    className="mr-3 h-4 w-4 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                  />
                  <span>{brand}</span>
                </span>
                {hasFacetData && (
                  <span className="text-xs text-gray-400">({count})</span>
                )}
              </label>
            );
          })}
        </div>
      </div>

      {/* Size Filter */}
      <div className="border-b border-gray-100 pb-5">
        <p className="mb-3 block text-sm font-semibold text-gray-800">Size</p>
        <div className="flex flex-wrap gap-2">
          {sizes.map((size) => {
            const count = getCount("size", size);
            const isSelected = includesOption(filters.size, size);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <label
                key={size}
                title={hasFacetData ? `${size} (${count})` : size}
                className={`flex h-10 min-w-11 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-all ${
                  isSelected
                    ? "border-black bg-black text-white shadow-sm"
                    : isDisabled
                      ? "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-300"
                      : "cursor-pointer border-gray-200 text-gray-700 hover:border-gray-400 hover:bg-gray-50"
                }`}
              >
                <input
                  type="checkbox"
                  name="size"
                  value={size}
                  disabled={isDisabled}
                  checked={isSelected}
                  className="sr-only"
                  onChange={(event) =>
                    handleCheckboxChange("size", size, event.target.checked)
                  }
                />
                {size}
              </label>
            );
          })}
        </div>
      </div>

      {/* Material Filter */}
      <div className="border-b border-gray-100 pb-5">
        <p className="mb-3 block text-sm font-semibold text-gray-800">
          Material
        </p>
        <div className="space-y-2.5">
          {materials.map((material) => {
            const count = getCount("material", material);
            const isSelected = includesOption(filters.material, material);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <label
                key={material}
                className={`flex items-center justify-between text-sm transition ${
                  isDisabled
                    ? "cursor-not-allowed text-gray-300"
                    : "cursor-pointer text-gray-600 hover:text-gray-900"
                }`}
              >
                <span className="flex items-center">
                  <input
                    type="checkbox"
                    name="material"
                    value={material}
                    disabled={isDisabled}
                    checked={isSelected}
                    onChange={(event) =>
                      handleCheckboxChange(
                        "material",
                        material,
                        event.target.checked,
                      )
                    }
                    className="mr-3 h-4 w-4 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                  />
                  <span>{material}</span>
                </span>
                {hasFacetData && (
                  <span className="text-xs text-gray-400">({count})</span>
                )}
              </label>
            );
          })}
        </div>
      </div>

      {/* Price Range Filter */}
      <div>
        <label
          htmlFor="filter-max-price"
          className="mb-2 block text-sm font-semibold text-gray-800"
        >
          Price Range
        </label>
        <div className="space-y-3">
          <input
            id="filter-max-price"
            type="range"
            min="0"
            max={MAX_PRICE_CEILING}
            value={displayedMaxPrice}
            onChange={handlePriceSliderChange}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-black"
          />
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-gray-600">
            <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1">
              <span>$</span>
              <input
                type="number"
                aria-label="Minimum price"
                min="0"
                max={displayedMaxPrice}
                value={filters.minPrice}
                onChange={handleMinPriceChange}
                className="w-12 bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
              />
            </div>
            <span className="text-gray-400">to</span>
            <span className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 font-semibold text-gray-900">
              ${displayedMaxPrice}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
