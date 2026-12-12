import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext";
import { getFilterableAttributesForCategory } from "../../data/attributeRegistry";
import { getLocationOption } from "../../data/locations";
import { getFulfillmentMeta } from "../../utils/listingHelpers";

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
const DEFAULT_COLORS = [
  "Black",
  "White",
  "Red",
  "Blue",
  "Green",
  "Yellow",
  "Pink",
  "Purple",
];
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "64GB", "128GB", "256GB", "512GB"];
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
const FLOW_ORDER = ["buy_now", "contact_seller", "booking"];

function getPriceCeiling(collection = "all", selectedCategory = "") {
  const slug = String(selectedCategory || collection || "all").toLowerCase();
  if (slug.includes("car") || slug.includes("vehicle") || slug.includes("motor")) {
    return 40000;
  }
  if (slug.includes("phone") || slug.includes("laptop") || slug.includes("electronic")) {
    return 1800;
  }
  if (slug === "all") {
    return 30000;
  }
  return 500;
}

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

function hasAnyFacetEntries(facetMap) {
  if (!facetMap) return false;
  return Object.values(facetMap).some((count) => Number(count) > 0);
}

export default function FilterSideBar({ facets = {}, collection = "all" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draftMaxPrice, setDraftMaxPrice] = useState(null);
  const priceTimerRef = useRef(null);
  const { formatPrice, selectedLocation, setSelectedLocation } = useMarketplace();

  const hasFacetData = Object.keys(facets).length > 0;
  const maxPriceCeiling = getPriceCeiling(collection, searchParams.get("category") || "");

  const filters = useMemo(() => {
    const rawMin = Number(searchParams.get("minPrice"));
    const rawMax = Number(searchParams.get("maxPrice"));

    const attrParams = {};
    for (const [k, v] of searchParams.entries()) {
      if (k.startsWith("attr_") && v) {
        attrParams[k] = v.split(",").filter(Boolean);
      }
    }

    return {
      category: searchParams.get("category") || "",
      fulfillmentType: searchParams.get("fulfillmentType")
        ? searchParams.get("fulfillmentType").split(",").filter(Boolean)
        : [],
      location:
        searchParams.get("location") ??
        (selectedLocation && selectedLocation !== "all" ? selectedLocation : ""),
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
        Number.isFinite(rawMax) && rawMax > 0 ? rawMax : maxPriceCeiling,
      attrParams,
    };
  }, [searchParams, selectedLocation, maxPriceCeiling]);

  const categories = useMemo(
    () =>
      mergeDynamicOptions(
        facets.category,
        DEFAULT_CATEGORIES,
        filters.category ? [filters.category] : [],
      ),
    [facets.category, filters.category],
  );

  const showGender =
    !hasFacetData ||
    hasAnyFacetEntries(facets.gender) ||
    Boolean(filters.gender);

  const genders = useMemo(
    () =>
      mergeDynamicOptions(
        facets.gender,
        DEFAULT_GENDERS,
        filters.gender ? [filters.gender] : [],
      ),
    [facets.gender, filters.gender],
  );

  const showColor =
    !hasFacetData ||
    hasAnyFacetEntries(facets.color) ||
    Boolean(filters.color);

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

  const showSize =
    !hasFacetData ||
    hasAnyFacetEntries(facets.size) ||
    filters.size.length > 0;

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

  const showMaterial =
    !hasFacetData ||
    hasAnyFacetEntries(facets.material) ||
    filters.material.length > 0;

  const materials = useMemo(
    () =>
      mergeDynamicOptions(
        facets.material,
        DEFAULT_MATERIALS,
        filters.material,
      ).sort((a, b) => a.localeCompare(b)),
    [facets.material, filters.material],
  );

  const activeCategorySlug =
    filters.category || (collection !== "all" ? collection : "");

  const schemaFields = useMemo(() => {
    if (!activeCategorySlug) return [];
    return getFilterableAttributesForCategory(activeCategorySlug).filter(
      (field) => {
        if (field.key === "gender" && showGender) return false;
        if (field.key === "material" && showMaterial) return false;
        return true;
      },
    );
  }, [activeCategorySlug, showGender, showMaterial]);

  const activeFlowsCount = FLOW_ORDER.filter(
    (flow) => (facets.fulfillmentType?.[flow] || 0) > 0,
  ).length;
  const showFlowFilter =
    activeFlowsCount > 1 || filters.fulfillmentType.length > 0;

  const locationOptions = useMemo(() => {
    if (!facets.location) return [];
    return Object.entries(facets.location)
      .filter(([, count]) => count > 0)
      .map(([slug, count]) => ({
        slug,
        label: getLocationOption(slug).label,
        count,
      }));
  }, [facets.location]);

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
    if (name === "location") {
      const nextSlug = isSameOption(filters.location, value) ? "all" : value;
      setSelectedLocation(nextSlug);
    }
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
    const current =
      name.startsWith("attr_") ? filters.attrParams[name] || [] : filters[name] || [];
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
        if (nextMax >= maxPriceCeiling) {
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
    setSelectedLocation("all");
    commitParams((updated) => {
      [
        "category",
        "fulfillmentType",
        "location",
        "gender",
        "color",
        "size",
        "material",
        "brand",
        "minPrice",
        "maxPrice",
      ].forEach((key) => updated.delete(key));
      for (const k of Array.from(updated.keys())) {
        if (k.startsWith("attr_")) updated.delete(k);
      }
    });
  };

  const getCount = (dimension, option) => facets?.[dimension]?.[option] ?? 0;
  const displayedMaxPrice =
    draftMaxPrice !== null ? draftMaxPrice : filters.maxPrice;

  const hasActiveFacetFilters =
    Boolean(filters.category) ||
    filters.fulfillmentType.length > 0 ||
    Boolean(filters.location) ||
    Boolean(filters.gender) ||
    Boolean(filters.color) ||
    filters.size.length > 0 ||
    filters.material.length > 0 ||
    filters.brand.length > 0 ||
    Object.keys(filters.attrParams).length > 0 ||
    filters.minPrice > 0 ||
    filters.maxPrice < maxPriceCeiling;

  return (
    <div className="w-full space-y-4 overflow-x-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 lg:w-64">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
        <h2 className="text-base font-bold tracking-tight text-gray-900">
          Filters
        </h2>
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

      {/* Transaction Flow Filter */}
      {showFlowFilter && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Transaction Type
          </p>
          <div className="space-y-2">
            {FLOW_ORDER.map((flow) => {
              const meta = getFulfillmentMeta(flow);
              const count = getCount("fulfillmentType", flow);
              const isSelected = includesOption(filters.fulfillmentType, flow);
              const isDisabled = hasFacetData && count === 0 && !isSelected;

              return (
                <label
                  key={flow}
                  className={`flex items-center justify-between gap-2 text-xs transition ${
                    isDisabled
                      ? "cursor-not-allowed text-gray-300"
                      : "cursor-pointer text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <span className="flex min-w-0 flex-1 items-center">
                    <input
                      type="checkbox"
                      name="fulfillmentType"
                      value={flow}
                      disabled={isDisabled}
                      checked={isSelected}
                      onChange={(event) =>
                        handleCheckboxChange(
                          "fulfillmentType",
                          flow,
                          event.target.checked,
                        )
                      }
                      className="mr-2.5 h-3.5 w-3.5 shrink-0 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                    />
                    <span className="truncate">{meta.shortLabel}</span>
                  </span>
                  {hasFacetData && (
                    <span className="shrink-0 text-[11px] text-gray-400">
                      ({count})
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Location Facet */}
      {locationOptions.length > 0 && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Ethiopia Location
          </p>
          <div className="max-h-40 space-y-1 overflow-x-hidden overflow-y-auto pr-1">
            {locationOptions.map((loc) => {
              const isSelected = isSameOption(filters.location, loc.slug);
              return (
                <button
                  type="button"
                  key={loc.slug}
                  onClick={() => handleSingleToggle("location", loc.slug)}
                  className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs font-medium transition ${
                    isSelected
                      ? "bg-black font-semibold text-white"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <span className="truncate">{loc.label}</span>
                  <span
                    className={`shrink-0 ${
                      isSelected ? "text-gray-300" : "text-gray-400"
                    }`}
                  >
                    ({loc.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category Filter */}
      {categories.length > 0 && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Category
          </p>
          <div className="space-y-1">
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
                  className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition ${
                    isSelected
                      ? "bg-black font-semibold text-white"
                      : isDisabled
                        ? "cursor-not-allowed text-gray-300"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  {hasFacetData && (
                    <span
                      className={`shrink-0 text-[11px] ${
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
      )}

      {/* Dynamic Schema-Driven Category Attributes */}
      {schemaFields.map((field) => {
        const paramKey = `attr_${field.key}`;
        const attrFacets = facets?.dynamicAttributes?.[field.key] || {};
        const selectedVals = filters.attrParams[paramKey] || [];
        const rawOptions =
          field.type === "boolean"
            ? ["true", "false"]
            : mergeDynamicOptions(attrFacets, field.options || [], selectedVals);

        if (rawOptions.length === 0) return null;

        return (
          <div key={field.key} className="border-b border-gray-100 pb-4">
            <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
              {field.label}
            </p>
            <div className="space-y-1.5">
              {rawOptions.map((opt) => {
                const count = attrFacets[opt] ?? 0;
                const isSelected = includesOption(selectedVals, opt);
                const isDisabled = hasFacetData && count === 0 && !isSelected;
                const displayOpt =
                  field.type === "boolean"
                    ? opt === "true"
                      ? "Yes"
                      : "No"
                    : field.unit
                      ? `${opt} ${field.unit}`
                      : opt;

                return (
                  <label
                    key={opt}
                    className={`flex items-center justify-between gap-2 text-xs transition ${
                      isDisabled
                        ? "cursor-not-allowed text-gray-300"
                        : "cursor-pointer text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <span className="flex min-w-0 flex-1 items-center">
                      <input
                        type="checkbox"
                        name={paramKey}
                        value={opt}
                        disabled={isDisabled}
                        checked={isSelected}
                        onChange={(event) =>
                          handleCheckboxChange(
                            paramKey,
                            opt,
                            event.target.checked,
                          )
                        }
                        className="mr-2.5 h-3.5 w-3.5 shrink-0 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                      />
                      <span className="truncate">{displayOpt}</span>
                    </span>
                    {hasFacetData && (
                      <span className="shrink-0 text-[11px] text-gray-400">
                        ({count})
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Gender Filter */}
      {showGender && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Gender
          </p>
          <div className="grid grid-cols-2 gap-1.5">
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
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-all duration-200 ${
                    isSelected
                      ? "border-black bg-black font-semibold text-white"
                      : isDisabled
                        ? "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-300"
                        : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <span className="truncate">{gender}</span>
                  {hasFacetData && (
                    <span
                      className={`shrink-0 text-[11px] ${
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
      )}

      {/* Color Filter */}
      {showColor && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Color
          </p>
          <div className="flex flex-wrap gap-2">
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
                  className={`relative h-6 w-6 rounded-full border transition-transform duration-150 focus:outline-none ${
                    isSelected
                      ? "scale-105 ring-2 ring-black ring-offset-1"
                      : isDisabled
                        ? "cursor-not-allowed opacity-25"
                        : "cursor-pointer hover:scale-110"
                  } ${isWhite ? "border-gray-300" : "border-transparent"}`}
                  style={{ backgroundColor: hex }}
                >
                  {isSelected && (
                    <span
                      className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold ${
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
      )}

      {/* Brand Filter */}
      <div className="max-h-52 overflow-x-hidden overflow-y-auto border-b border-gray-100 pb-4 pr-1">
        <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
          Brand / Provider
        </p>
        <div className="space-y-1.5">
          {brands.map((brand) => {
            const count = getCount("brand", brand);
            const isSelected = includesOption(filters.brand, brand);
            const isDisabled = hasFacetData && count === 0 && !isSelected;

            return (
              <label
                key={brand}
                className={`flex items-center justify-between gap-2 text-xs transition ${
                  isDisabled
                    ? "cursor-not-allowed text-gray-300"
                    : "cursor-pointer text-gray-600 hover:text-gray-900"
                }`}
              >
                <span className="flex min-w-0 flex-1 items-center">
                  <input
                    type="checkbox"
                    name="brand"
                    value={brand}
                    disabled={isDisabled}
                    checked={isSelected}
                    onChange={(event) =>
                      handleCheckboxChange("brand", brand, event.target.checked)
                    }
                    className="mr-2.5 h-3.5 w-3.5 shrink-0 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                  />
                  <span className="truncate">{brand}</span>
                </span>
                {hasFacetData && (
                  <span className="shrink-0 text-[11px] text-gray-400">
                    ({count})
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>

      {/* Size / Capacity Filter */}
      {showSize && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            {activeCategorySlug.includes("phone") ? "Storage Size" : "Size"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sizes.map((size) => {
              const count = getCount("size", size);
              const isSelected = includesOption(filters.size, size);
              const isDisabled = hasFacetData && count === 0 && !isSelected;

              return (
                <label
                  key={size}
                  title={hasFacetData ? `${size} (${count})` : size}
                  className={`flex h-8 min-w-10 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-all ${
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
      )}

      {/* Material Filter */}
      {showMaterial && (
        <div className="border-b border-gray-100 pb-4">
          <p className="mb-2.5 block text-xs font-semibold uppercase tracking-wide text-gray-800">
            Material
          </p>
          <div className="space-y-1.5">
            {materials.map((material) => {
              const count = getCount("material", material);
              const isSelected = includesOption(filters.material, material);
              const isDisabled = hasFacetData && count === 0 && !isSelected;

              return (
                <label
                  key={material}
                  className={`flex items-center justify-between gap-2 text-xs transition ${
                    isDisabled
                      ? "cursor-not-allowed text-gray-300"
                      : "cursor-pointer text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <span className="flex min-w-0 flex-1 items-center">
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
                      className="mr-2.5 h-3.5 w-3.5 shrink-0 rounded border-gray-300 text-black focus:ring-black disabled:opacity-40"
                    />
                    <span className="truncate">{material}</span>
                  </span>
                  {hasFacetData && (
                    <span className="shrink-0 text-[11px] text-gray-400">
                      ({count})
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range Filter */}
      <div>
        <label
          htmlFor="filter-max-price"
          className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-800"
        >
          Price Range
        </label>
        <div className="space-y-2.5">
          <input
            id="filter-max-price"
            type="range"
            min="0"
            max={maxPriceCeiling}
            step={maxPriceCeiling >= 5000 ? 500 : 10}
            value={Math.min(displayedMaxPrice, maxPriceCeiling)}
            onChange={handlePriceSliderChange}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-black"
          />
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-medium text-gray-600">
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
            <span className="max-w-full truncate rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs font-semibold text-gray-900">
              {formatPrice(displayedMaxPrice, "USD")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
