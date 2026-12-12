import {
  formatAttributeValue,
  getSpecAttributesForCategory,
  type AttributeFieldSchema,
} from "../data/attributeRegistry.ts";
import { getCategoryBreadcrumbs } from "../data/taxonomy.ts";
import type { Listing } from "../types/listing.ts";
import { FREE_SHIPPING_THRESHOLD } from "./cartHelpers.ts";
import {
  calculateCheckoutShipping,
  getTaxRateForCountry,
} from "./checkoutHelpers.ts";
import { convertCurrencyAmount } from "./currencyHelpers.ts";
import { getListingPriceRange } from "./listingHelpers.ts";

export type SpecWinnerDirection = "higher" | "lower" | "boolean_true" | null;

const SPEC_DIRECTION_MAP: Readonly<Record<string, SpecWinnerDirection>> = {
  storageGb: "higher",
  ramGb: "higher",
  batteryHealth: "higher",
  warrantyMonths: "higher",
  year: "higher",
  yearsExperience: "higher",
  mileageKm: "lower",
  dualSim: "boolean_true",
  emergencyAvailable: "boolean_true",
  licensed: "boolean_true",
};

const SPEC_WINNER_LABELS: Readonly<Record<string, string>> = {
  mileageKm: "Lowest km",
  year: "Newest",
  warrantyMonths: "Longest",
  batteryHealth: "Highest",
  storageGb: "Most storage",
  ramGb: "Most RAM",
  yearsExperience: "Most exp.",
};

export interface ComparisonSpecRow {
  key: string;
  label: string;
  cells: string[];
  hasDifference: boolean;
  direction: SpecWinnerDirection;
  winnerIndices: number[];
  winnerLabel: string;
}

export interface LandedCostBreakdown {
  basePriceUsd: number;
  estimatedShippingUsd: number;
  estimatedTaxUsd: number;
  taxRate: number;
  landedTotalUsd: number;
  modeNote: string;
}

export interface CategoryMedianStats {
  categoryLabel: string;
  peerCount: number;
  medianPriceUsd: number;
  percentVsMedian: number;
  tone: "value" | "neutral" | "premium";
  badgeLabel: string;
}

export interface RankedComparisonItem {
  listingId: string;
  landedCost: LandedCostBreakdown;
  medianStats: CategoryMedianStats;
  specWinsCount: number;
  valueScore: number;
  rank: number;
  isOverallWinner: boolean;
}

export interface ComparisonMatrixAnalysis {
  specRows: ComparisonSpecRow[];
  ratingWinnerIndices: number[];
  landedCostWinnerIndices: number[];
  items: RankedComparisonItem[];
}

/** Exact statistical median for finite numeric arrays. */
export function computeMedianNumber(values: readonly number[]): number | null {
  const finite = values.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (finite.length === 0) return null;
  const mid = Math.floor(finite.length / 2);
  if (finite.length % 2 === 1) {
    return finite[mid];
  }
  return Number(((finite[mid - 1] + finite[mid]) / 2).toFixed(2));
}

/**
 * Computes transparent estimated delivered cost in USD (base price + destination
 * shipping + VAT for checkout-settled goods, or direct local pickup for classifieds).
 */
export function computeListingLandedCost(
  listing: Listing,
  destinationCountry = "Ethiopia",
): LandedCostBreakdown {
  const { price } = getListingPriceRange(listing);
  const basePriceUsd = Number(
    convertCurrencyAmount(price, "USD", listing.currency || "USD").toFixed(2),
  );

  if (listing.fulfillmentType !== "buy_now") {
    return {
      basePriceUsd,
      estimatedShippingUsd: 0,
      estimatedTaxUsd: 0,
      taxRate: 0,
      landedTotalUsd: basePriceUsd,
      modeNote:
        listing.fulfillmentType === "contact_seller"
          ? "Local pickup / direct inspection"
          : "On-site service rate",
    };
  }

  const freeShipping = basePriceUsd >= FREE_SHIPPING_THRESHOLD;
  const shipping = calculateCheckoutShipping({
    shippingMethodId: "standard",
    country: destinationCountry,
    isFreeStandardShipping: freeShipping,
  });
  const taxRate = getTaxRateForCountry(destinationCountry);
  const estimatedTaxUsd = Number((basePriceUsd * taxRate).toFixed(2));
  const landedTotalUsd = Number(
    (basePriceUsd + shipping.cost + estimatedTaxUsd).toFixed(2),
  );

  return {
    basePriceUsd,
    estimatedShippingUsd: shipping.cost,
    estimatedTaxUsd,
    taxRate,
    landedTotalUsd,
    modeNote: `${freeShipping ? "Free std shipping" : `+$${shipping.cost} std shipping`} + ${Math.round(taxRate * 100)}% ${destinationCountry} VAT`,
  };
}

/** Benchmarks a listing's USD base price against published peers in the same category. */
export function computeCategoryMedianBenchmark(
  listing: Listing,
  catalog: readonly Listing[] = [],
): CategoryMedianStats {
  const { price } = getListingPriceRange(listing);
  const basePriceUsd = convertCurrencyAmount(
    price,
    "USD",
    listing.currency || "USD",
  );

  const breadcrumbs = getCategoryBreadcrumbs(
    listing.categoryId || listing.category,
  );
  const leafCat = listing.categoryId || listing.category || "marketplace";
  const rootCat = breadcrumbs[0]?.id || leafCat;

  let peers = catalog.filter(
    (candidate) =>
      candidate.status === "published" &&
      (candidate.categoryId === leafCat || candidate.category === listing.category),
  );
  let categoryLabel = breadcrumbs[breadcrumbs.length - 1]?.name || listing.category;

  if (peers.length < 2 && rootCat) {
    const ancestorPeers = catalog.filter((candidate) => {
      if (candidate.status !== "published") return false;
      const candTrail = getCategoryBreadcrumbs(
        candidate.categoryId || candidate.category,
      );
      return candTrail[0]?.id === rootCat;
    });
    if (ancestorPeers.length >= 2) {
      peers = ancestorPeers;
      categoryLabel = breadcrumbs[0]?.name || categoryLabel;
    }
  }

  const peerPricesUsd = peers.map((peer) => {
    const pRange = getListingPriceRange(peer);
    return convertCurrencyAmount(pRange.price, "USD", peer.currency || "USD");
  });

  const medianPriceUsd = computeMedianNumber(peerPricesUsd) ?? basePriceUsd;
  const percentVsMedian =
    medianPriceUsd > 0
      ? Math.round(((basePriceUsd - medianPriceUsd) / medianPriceUsd) * 100)
      : 0;

  let tone: CategoryMedianStats["tone"] = "neutral";
  let badgeLabel = "At category median";

  if (percentVsMedian <= -10) {
    tone = "value";
    badgeLabel = `${Math.abs(percentVsMedian)}% below median`;
  } else if (percentVsMedian >= 10) {
    tone = "premium";
    badgeLabel = `${percentVsMedian}% above median`;
  } else if (percentVsMedian !== 0) {
    badgeLabel = `${percentVsMedian > 0 ? "+" : ""}${percentVsMedian}% vs median`;
  }

  return {
    categoryLabel,
    peerCount: peers.length,
    medianPriceUsd,
    percentVsMedian,
    tone,
    badgeLabel,
  };
}

function resolveWinnersForRow(
  rawValues: unknown[],
  direction: SpecWinnerDirection,
  fieldKey: string,
): { winnerIndices: number[]; winnerLabel: string } {
  if (!direction || rawValues.length < 2) {
    return { winnerIndices: [], winnerLabel: "" };
  }

  if (direction === "boolean_true") {
    const bools = rawValues.map((val) =>
      typeof val === "boolean" ? val : null,
    );
    const trueIndices: number[] = [];
    let hasFalse = false;
    bools.forEach((val, idx) => {
      if (val === true) trueIndices.push(idx);
      else if (val === false) hasFalse = true;
    });
    if (trueIndices.length > 0 && hasFalse) {
      return { winnerIndices: trueIndices, winnerLabel: "Included" };
    }
    return { winnerIndices: [], winnerLabel: "" };
  }

  const nums = rawValues.map((val) => {
    if (val === undefined || val === null || val === "") return null;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  });

  const validNums = nums.filter((n): n is number => n !== null);
  const distinct = new Set(validNums);
  if (distinct.size < 2) {
    return { winnerIndices: [], winnerLabel: "" };
  }

  const target =
    direction === "higher" ? Math.max(...validNums) : Math.min(...validNums);
  const winnerIndices: number[] = [];
  nums.forEach((val, idx) => {
    if (val === target) winnerIndices.push(idx);
  });

  return {
    winnerIndices,
    winnerLabel: SPEC_WINNER_LABELS[fieldKey] || "Best",
  };
}

/**
 * Computes full side-by-side comparison analytics: aligned spec rows with
 * polarity-aware winners, landed cost totals, category-median benchmarks, and
 * deterministic composite value ranking (`#1 Best Value`, etc.).
 */
export function evaluateComparisonMatrix(
  compareListings: readonly Listing[],
  catalog: readonly Listing[] = [],
  destinationCountry = "Ethiopia",
): ComparisonMatrixAnalysis {
  const fieldMap = new Map<string, AttributeFieldSchema>();
  for (const listing of compareListings) {
    for (const field of getSpecAttributesForCategory(
      listing.categoryId || listing.category,
    )) {
      if (!fieldMap.has(field.key)) {
        fieldMap.set(field.key, field);
      }
    }
  }

  const specRows: ComparisonSpecRow[] = Array.from(fieldMap.values()).map(
    (field) => {
      const rawValues = compareListings.map(
        (listing) =>
          listing.attributes?.[field.key] ??
          (listing as unknown as Record<string, unknown>)[field.key],
      );
      const cells = rawValues.map((raw) =>
        raw !== undefined && raw !== null && raw !== ""
          ? formatAttributeValue(
              field,
              raw as string | number | boolean | string[],
            )
          : "—",
      );
      const distinctValues = new Set(cells.filter((val) => val !== "—"));
      const direction = SPEC_DIRECTION_MAP[field.key] ?? null;
      const { winnerIndices, winnerLabel } = resolveWinnersForRow(
        rawValues,
        direction,
        field.key,
      );

      return {
        key: field.key,
        label: field.label,
        cells,
        hasDifference: distinctValues.size > 1,
        direction,
        winnerIndices,
        winnerLabel,
      };
    },
  );

  const landedCosts = compareListings.map((listing) =>
    computeListingLandedCost(listing, destinationCountry),
  );
  const medianStatsList = compareListings.map((listing) =>
    computeCategoryMedianBenchmark(listing, catalog),
  );

  // Landed cost winner (lowest positive cost when items differ)
  let landedCostWinnerIndices: number[] = [];
  if (landedCosts.length >= 2) {
    const costVals = landedCosts.map((c) => c.landedTotalUsd);
    if (new Set(costVals).size > 1) {
      const minCost = Math.min(...costVals);
      landedCostWinnerIndices = costVals
        .map((c, idx) => (c === minCost ? idx : -1))
        .filter((idx) => idx >= 0);
    }
  }

  // Rating winner
  let ratingWinnerIndices: number[] = [];
  if (compareListings.length >= 2) {
    const ratings = compareListings.map((l) => Number(l.rating || 0));
    if (new Set(ratings).size > 1) {
      const maxRating = Math.max(...ratings);
      ratingWinnerIndices = ratings
        .map((r, idx) => (r === maxRating ? idx : -1))
        .filter((idx) => idx >= 0);
    }
  }

  const maxSpecWins = Math.max(
    1,
    specRows.filter((r) => r.winnerIndices.length > 0).length + 2,
  );
  const costMin =
    landedCosts.length > 0
      ? Math.min(...landedCosts.map((c) => c.landedTotalUsd))
      : 0;
  const costMax =
    landedCosts.length > 0
      ? Math.max(...landedCosts.map((c) => c.landedTotalUsd))
      : 0;
  const costSpan = Math.max(0.01, costMax - costMin);

  const rawItems = compareListings.map((listing, idx) => {
    const specRowWins = specRows.reduce(
      (sum, row) => sum + (row.winnerIndices.includes(idx) ? 1 : 0),
      0,
    );
    const totalWins =
      specRowWins +
      (landedCostWinnerIndices.includes(idx) ? 1 : 0) +
      (ratingWinnerIndices.includes(idx) ? 1 : 0);

    // Normalized components (0..100 scale):
    // 45% Spec & Quality Wins | 30% Price / Landed Competitiveness | 15% Rating | 10% Median Advantage
    const specScore = (totalWins / maxSpecWins) * 45;
    const costScore =
      costMax > costMin
        ? ((costMax - landedCosts[idx].landedTotalUsd) / costSpan) * 30
        : 15;
    const ratingScore = (Math.min(5, Math.max(0, listing.rating || 0)) / 5) * 15;
    const medianPct = medianStatsList[idx].percentVsMedian;
    const medianAdvantage = Math.max(0, Math.min(10, 5 - medianPct * 0.25));

    const valueScore = Math.round(
      specScore + costScore + ratingScore + medianAdvantage,
    );

    return {
      listingId: listing._id,
      landedCost: landedCosts[idx],
      medianStats: medianStatsList[idx],
      specWinsCount: totalWins,
      valueScore,
      idx,
      rating: Number(listing.rating || 0),
    };
  });

  const sortedIndices = [...rawItems]
    .sort((a, b) => {
      if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
      if (a.landedCost.landedTotalUsd !== b.landedCost.landedTotalUsd) {
        return a.landedCost.landedTotalUsd - b.landedCost.landedTotalUsd;
      }
      return b.rating - a.rating;
    })
    .map((entry, rankIdx) => ({ idx: entry.idx, rank: rankIdx + 1 }));

  const rankByIdx = new Map(sortedIndices.map((s) => [s.idx, s.rank]));

  const items: RankedComparisonItem[] = rawItems.map((entry) => {
    const rank = rankByIdx.get(entry.idx) ?? 1;
    return {
      listingId: entry.listingId,
      landedCost: entry.landedCost,
      medianStats: entry.medianStats,
      specWinsCount: entry.specWinsCount,
      valueScore: entry.valueScore,
      rank,
      isOverallWinner: rank === 1 && compareListings.length >= 2,
    };
  });

  return {
    specRows,
    ratingWinnerIndices,
    landedCostWinnerIndices,
    items,
  };
}
