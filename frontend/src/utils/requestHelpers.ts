import {
  getAttributesForCategory,
  validateAttributesForCategory,
} from "../data/attributeRegistry.ts";
import { getCategoryById } from "../data/taxonomy.ts";
import type {
  BuyerRequest,
  BuyerRequestStatus,
  QuoteSpread,
  SellerQuote,
} from "../types/request.ts";

/**
 * Pure validation and comparison logic for the reverse marketplace.
 * Shared by the buyer form, the MSW handlers, and the seller lead feed so a
 * request accepted by the UI is never rejected by the API, and vice versa.
 */

export const REQUEST_DURATION_DAYS = 14;
export const MIN_QUOTE_LEAD_TIME_DAYS = 1;
export const MAX_QUOTE_LEAD_TIME_DAYS = 90;

export interface ValidationOutcome {
  isValid: boolean;
  errors: Record<string, string>;
}

export interface BuyerRequestDraft {
  title?: string;
  description?: string;
  categoryId?: string;
  attributes?: Record<string, unknown>;
  budgetMinUsd?: number | string;
  budgetMaxUsd?: number | string;
  location?: string;
}

/**
 * Validates a buyer request, including its category-specific attributes, which
 * are checked against the same schema registry that drives the seller listing
 * form. Only `required` schema fields are enforced — a buyer describing what
 * they want should not have to fill every spec a seller would.
 */
export function validateBuyerRequest(draft: BuyerRequestDraft): ValidationOutcome {
  const errors: Record<string, string> = {};

  const title = String(draft.title || "").trim();
  if (title.length < 6) {
    errors.title = "Give your request a title of at least 6 characters.";
  }

  const description = String(draft.description || "").trim();
  if (description.length < 20) {
    errors.description =
      "Describe what you need in at least 20 characters so sellers can quote accurately.";
  }

  const categoryId = String(draft.categoryId || "").trim();
  if (!categoryId) {
    errors.categoryId = "Choose a category.";
  } else if (!getCategoryById(categoryId)) {
    errors.categoryId = "That category no longer exists.";
  }

  if (!String(draft.location || "").trim()) {
    errors.location = "Choose where you need this.";
  }

  const min = Number(draft.budgetMinUsd);
  const max = Number(draft.budgetMaxUsd);
  if (!Number.isFinite(min) || min <= 0) {
    errors.budgetMinUsd = "Enter a minimum budget above 0.";
  }
  if (!Number.isFinite(max) || max <= 0) {
    errors.budgetMaxUsd = "Enter a maximum budget above 0.";
  }
  if (Number.isFinite(min) && Number.isFinite(max) && max < min) {
    errors.budgetMaxUsd = "Maximum budget cannot be below the minimum.";
  }

  // Attribute checks only apply once a valid category is known.
  if (categoryId && !errors.categoryId) {
    const attributeResult = validateAttributesForCategory(
      categoryId,
      draft.attributes || {},
    );
    for (const [key, message] of Object.entries(attributeResult.errors)) {
      errors[`attr_${key}`] = message;
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

export interface SellerQuoteDraft {
  priceUsd?: number | string;
  leadTimeDays?: number | string;
  message?: string;
}

/**
 * Validates a seller's bid. The price is deliberately *not* constrained to the
 * buyer's budget — a seller may quote above it and let the buyer decide — but
 * it must be a real positive amount with a plausible lead time.
 */
export function validateSellerQuote(draft: SellerQuoteDraft): ValidationOutcome {
  const errors: Record<string, string> = {};

  const price = Number(draft.priceUsd);
  if (!Number.isFinite(price) || price <= 0) {
    errors.priceUsd = "Enter a quote amount above 0.";
  }

  const lead = Number(draft.leadTimeDays);
  if (
    !Number.isFinite(lead) ||
    !Number.isInteger(lead) ||
    lead < MIN_QUOTE_LEAD_TIME_DAYS ||
    lead > MAX_QUOTE_LEAD_TIME_DAYS
  ) {
    errors.leadTimeDays = `Lead time must be a whole number between ${MIN_QUOTE_LEAD_TIME_DAYS} and ${MAX_QUOTE_LEAD_TIME_DAYS} days.`;
  }

  if (String(draft.message || "").trim().length < 10) {
    errors.message = "Add at least 10 characters explaining your quote.";
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

/** True when a request can still receive new bids. */
export function isRequestOpenForQuotes(
  request: Pick<BuyerRequest, "status" | "expiresAt">,
  now: Date = new Date(),
): boolean {
  if (request.status !== "open") return false;
  const expiry = new Date(request.expiresAt).getTime();
  return !Number.isFinite(expiry) || expiry > now.getTime();
}

/** Derives the effective status, surfacing expiry without a background job. */
export function resolveRequestStatus(
  request: Pick<BuyerRequest, "status" | "expiresAt">,
  now: Date = new Date(),
): BuyerRequestStatus {
  if (request.status !== "open") return request.status;
  const expiry = new Date(request.expiresAt).getTime();
  return Number.isFinite(expiry) && expiry <= now.getTime()
    ? "expired"
    : "open";
}

/** Summarises a bid set so buyers can compare at a glance. */
export function summarizeQuotes(quotes: SellerQuote[] = []): QuoteSpread {
  const live = quotes.filter((quote) => quote.status !== "declined");
  const prices = live
    .map((quote) => Number(quote.priceUsd))
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);

  let medianUsd: number | null = null;
  if (prices.length > 0) {
    const mid = Math.floor(prices.length / 2);
    medianUsd =
      prices.length % 2 === 0
        ? Number(((prices[mid - 1] + prices[mid]) / 2).toFixed(2))
        : prices[mid];
  }

  const acceptedQuote =
    quotes.find((quote) => quote.status === "accepted" || quote.status === "paid") ||
    null;

  return {
    count: live.length,
    lowestUsd: prices.length ? prices[0] : null,
    highestUsd: prices.length ? prices[prices.length - 1] : null,
    medianUsd,
    acceptedQuote,
    isPaid: quotes.some((quote) => quote.status === "paid"),
  };
}

/** Where a quote sits against the buyer's stated budget. */
export function describeQuoteVsBudget(
  quote: Pick<SellerQuote, "priceUsd">,
  request: Pick<BuyerRequest, "budgetMinUsd" | "budgetMaxUsd">,
): { label: string; withinBudget: boolean } {
  const price = Number(quote.priceUsd) || 0;
  if (price > request.budgetMaxUsd) {
    const over = Number((price - request.budgetMaxUsd).toFixed(2));
    return { label: `$${over} over budget`, withinBudget: false };
  }
  if (price < request.budgetMinUsd) {
    return { label: "Under stated budget", withinBudget: true };
  }
  return { label: "Within budget", withinBudget: true };
}

/**
 * Projects an accepted quote into a single checkout line so the existing
 * managed checkout can bill it, mirroring how an accepted chat offer is paid.
 */
export function buildQuoteCheckoutLine(
  request: Pick<BuyerRequest, "_id" | "title" | "categoryId">,
  quote: Pick<SellerQuote, "_id" | "priceUsd" | "sellerId" | "sellerName" | "sellerSlug">,
) {
  return {
    sku: `QUOTE-${quote._id}`,
    productId: request._id,
    slug: request._id,
    name: `Accepted quote — ${request.title}`,
    brand: quote.sellerName,
    color: "—",
    size: "—",
    price: Number(quote.priceUsd) || 0,
    originalPrice: null,
    quantity: 1,
    maxStock: 1,
    isUnavailable: false,
    unavailableReason: "",
    image: "",
    categoryId: request.categoryId,
    sellerId: quote.sellerId,
    sellerName: quote.sellerName,
    sellerSlug: quote.sellerSlug,
  };
}

/** Human label for the attribute summary shown on a request card. */
export function summarizeRequestAttributes(
  request: Pick<BuyerRequest, "categoryId" | "attributes">,
  limit = 3,
): Array<{ label: string; value: string }> {
  const fields = getAttributesForCategory(request.categoryId);
  const out: Array<{ label: string; value: string }> = [];

  for (const field of fields) {
    if (out.length >= limit) break;
    const raw = request.attributes?.[field.key];
    if (raw === undefined || raw === null || raw === "") continue;
    const value = Array.isArray(raw)
      ? raw.join(", ")
      : field.type === "boolean"
        ? raw
          ? "Yes"
          : "No"
        : field.unit
          ? `${raw} ${field.unit}`
          : String(raw);
    out.push({ label: field.label, value });
  }

  return out;
}
