import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import {
  SEED_BUYER_REQUESTS,
  SEED_SELLER_QUOTES,
} from "../../data/requestSeeds.ts";
import type { BuyerRequest, SellerQuote } from "../../types/request.ts";
import {
  REQUEST_DURATION_DAYS,
  isRequestOpenForQuotes,
  resolveRequestStatus,
  validateBuyerRequest,
  validateSellerQuote,
} from "../../utils/requestHelpers.ts";
import { applyMockDelay, readMockStore, writeMockStore } from "../storage.ts";

function loadRequests(): BuyerRequest[] {
  return readMockStore<BuyerRequest[]>(
    API_STORAGE_KEYS.BUYER_REQUESTS,
    SEED_BUYER_REQUESTS,
  );
}

function saveRequests(requests: BuyerRequest[]): BuyerRequest[] {
  return writeMockStore(API_STORAGE_KEYS.BUYER_REQUESTS, requests);
}

function loadQuotes(): SellerQuote[] {
  return readMockStore<SellerQuote[]>(
    API_STORAGE_KEYS.SELLER_QUOTES,
    SEED_SELLER_QUOTES,
  );
}

function saveQuotes(quotes: SellerQuote[]): SellerQuote[] {
  return writeMockStore(API_STORAGE_KEYS.SELLER_QUOTES, quotes);
}

/** Expiry is derived on read so no background job is needed. */
function withResolvedStatus(request: BuyerRequest): BuyerRequest {
  return { ...request, status: resolveRequestStatus(request) };
}

function validationError(errors: Record<string, string>) {
  return HttpResponse.json(
    {
      message: "Please correct the highlighted fields.",
      code: "VALIDATION_ERROR",
      fieldErrors: errors,
    },
    { status: 400 },
  );
}

export const requestsHandlers = [
  http.get("/api/requests", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const status = url.searchParams.get("status") || "";
    const categoryId = url.searchParams.get("categoryId") || "";
    const location = url.searchParams.get("location") || "";
    const buyerEmail = (url.searchParams.get("buyerEmail") || "").toLowerCase();
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();

    const quotes = loadQuotes();
    const items = loadRequests()
      .map(withResolvedStatus)
      .filter((item) => {
        if (status && item.status !== status) return false;
        if (categoryId && item.categoryId !== categoryId) return false;
        if (location && location !== "all" && item.location !== location) {
          return false;
        }
        if (buyerEmail && item.buyerEmail.toLowerCase() !== buyerEmail) {
          return false;
        }
        if (search) {
          const haystack = `${item.title} ${item.description}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .map((item) => ({
        ...item,
        quotes: quotes.filter((quote) => quote.requestId === item._id),
      }));

    return HttpResponse.json({ items, total: items.length });
  }),

  http.get("/api/requests/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const found = loadRequests().find((item) => item._id === params.id);
    if (!found) {
      return HttpResponse.json(
        { message: "Request not found", code: "REQUEST_NOT_FOUND" },
        { status: 404 },
      );
    }
    return HttpResponse.json({
      ...withResolvedStatus(found),
      quotes: loadQuotes().filter((quote) => quote.requestId === found._id),
    });
  }),

  http.post("/api/requests", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as Record<string, unknown>;

    const outcome = validateBuyerRequest(body);
    if (!outcome.isValid) return validationError(outcome.errors);

    const buyerEmail = String(body.buyerEmail || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
      return validationError({ buyerEmail: "A valid buyer email is required." });
    }

    const now = new Date();
    const created: BuyerRequest = {
      _id: `req-${now.getTime()}`,
      buyerEmail,
      buyerName: String(body.buyerName || "Marketplace Buyer").trim(),
      title: String(body.title).trim(),
      description: String(body.description).trim(),
      categoryId: String(body.categoryId),
      attributes: (body.attributes as Record<string, unknown>) || {},
      budgetMinUsd: Number(body.budgetMinUsd),
      budgetMaxUsd: Number(body.budgetMaxUsd),
      location: String(body.location),
      status: "open",
      createdAt: now.toISOString(),
      expiresAt: new Date(
        now.getTime() + REQUEST_DURATION_DAYS * 86400000,
      ).toISOString(),
    };

    saveRequests([created, ...loadRequests()]);
    return HttpResponse.json({ ...created, quotes: [] }, { status: 201 });
  }),

  http.patch("/api/requests/:id/close", async ({ params, request }) => {
    await applyMockDelay(request);
    const requests = loadRequests();
    const index = requests.findIndex((item) => item._id === params.id);
    if (index === -1) {
      return HttpResponse.json(
        { message: "Request not found", code: "REQUEST_NOT_FOUND" },
        { status: 404 },
      );
    }

    const next = [...requests];
    next[index] = { ...next[index], status: "closed" };
    saveRequests(next);

    // Outstanding bids are declined so sellers are not left waiting.
    const quotes = loadQuotes().map((quote) =>
      quote.requestId === params.id && quote.status === "pending"
        ? { ...quote, status: "declined" as const }
        : quote,
    );
    saveQuotes(quotes);

    return HttpResponse.json({
      ...next[index],
      quotes: quotes.filter((quote) => quote.requestId === params.id),
    });
  }),

  http.post("/api/requests/:id/quotes", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as Record<string, unknown>;

    const target = loadRequests().find((item) => item._id === params.id);
    if (!target) {
      return HttpResponse.json(
        { message: "Request not found", code: "REQUEST_NOT_FOUND" },
        { status: 404 },
      );
    }

    if (!isRequestOpenForQuotes(target)) {
      return HttpResponse.json(
        {
          message: "This request is no longer accepting quotes.",
          code: "REQUEST_CLOSED",
        },
        { status: 409 },
      );
    }

    const outcome = validateSellerQuote(body);
    if (!outcome.isValid) return validationError(outcome.errors);

    const sellerId = String(body.sellerId || "").trim();
    if (!sellerId) {
      return validationError({ sellerId: "A seller id is required." });
    }

    const quotes = loadQuotes();
    // One live bid per seller per request keeps the comparison honest.
    if (
      quotes.some(
        (quote) =>
          quote.requestId === target._id &&
          quote.sellerId === sellerId &&
          quote.status !== "declined",
      )
    ) {
      return HttpResponse.json(
        {
          message: "You already have an active quote on this request.",
          code: "DUPLICATE_QUOTE",
        },
        { status: 409 },
      );
    }

    const created: SellerQuote = {
      _id: `quo-${Date.now()}`,
      requestId: target._id,
      sellerId,
      sellerName: String(body.sellerName || "Seller").trim(),
      sellerSlug: body.sellerSlug ? String(body.sellerSlug) : undefined,
      priceUsd: Number(Number(body.priceUsd).toFixed(2)),
      leadTimeDays: Number(body.leadTimeDays),
      message: String(body.message).trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    saveQuotes([...quotes, created]);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch("/api/quotes/:id/accept", async ({ params, request }) => {
    await applyMockDelay(request);
    const quotes = loadQuotes();
    const target = quotes.find((quote) => quote._id === params.id);
    if (!target) {
      return HttpResponse.json(
        { message: "Quote not found", code: "QUOTE_NOT_FOUND" },
        { status: 404 },
      );
    }

    if (target.status === "paid") {
      return HttpResponse.json(
        {
          message: "This quote has already been paid.",
          code: "OFFER_ALREADY_PAID",
        },
        { status: 409 },
      );
    }

    const requests = loadRequests();
    const requestIndex = requests.findIndex(
      (item) => item._id === target.requestId,
    );
    if (requestIndex === -1) {
      return HttpResponse.json(
        { message: "Request not found", code: "REQUEST_NOT_FOUND" },
        { status: 404 },
      );
    }

    // Accepting one bid declines the rest, so only one quote is ever payable.
    const nextQuotes = quotes.map((quote) => {
      if (quote._id === target._id) return { ...quote, status: "accepted" as const };
      if (quote.requestId === target.requestId && quote.status === "pending") {
        return { ...quote, status: "declined" as const };
      }
      return quote;
    });
    saveQuotes(nextQuotes);

    const nextRequests = [...requests];
    nextRequests[requestIndex] = {
      ...nextRequests[requestIndex],
      status: "awarded",
      awardedQuoteId: target._id,
    };
    saveRequests(nextRequests);

    return HttpResponse.json({
      ...nextRequests[requestIndex],
      quotes: nextQuotes.filter((quote) => quote.requestId === target.requestId),
    });
  }),

  http.patch("/api/quotes/:id/paid", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json().catch(() => ({}))) as {
      orderId?: string;
    };

    const quotes = loadQuotes();
    const target = quotes.find((quote) => quote._id === params.id);
    if (!target) {
      return HttpResponse.json(
        { message: "Quote not found", code: "QUOTE_NOT_FOUND" },
        { status: 404 },
      );
    }

    // Guards double payment if a buyer reloads or reuses the checkout link.
    if (target.status === "paid") {
      return HttpResponse.json(
        {
          message: "This quote has already been paid.",
          code: "OFFER_ALREADY_PAID",
        },
        { status: 409 },
      );
    }

    if (target.status !== "accepted") {
      return HttpResponse.json(
        {
          message: "Only an accepted quote can be paid.",
          code: "QUOTE_NOT_ACCEPTED",
        },
        { status: 409 },
      );
    }

    const nextQuotes = quotes.map((quote) =>
      quote._id === target._id
        ? {
            ...quote,
            status: "paid" as const,
            orderId: body.orderId,
            paidAt: new Date().toISOString(),
          }
        : quote,
    );
    saveQuotes(nextQuotes);

    return HttpResponse.json(
      nextQuotes.find((quote) => quote._id === target._id),
    );
  }),
];
