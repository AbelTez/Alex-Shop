import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import type { BookingRecord, OfferRecord } from "../../api/interactionsApi.ts";
import { SEED_LISTINGS } from "../../data/listings.ts";
import {
  isBookingListing,
  isContactSellerListing,
  type Listing,
} from "../../types/listing.ts";
import { convertCurrencyAmount } from "../../utils/currencyHelpers.ts";
import {
  applyMockDelay,
  normalizeListingRecord,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import { upsertListingOfferIntoThread } from "./chatHandlers.ts";

function loadListings(): Listing[] {
  return readMockStore<unknown[]>(API_STORAGE_KEYS.LISTINGS, SEED_LISTINGS).map(
    normalizeListingRecord,
  );
}

export const interactionsHandlers = [
  http.get("/api/listings/:id/offers", async ({ params, request }) => {
    await applyMockDelay(request);
    const offers = readMockStore<OfferRecord[]>(API_STORAGE_KEYS.OFFERS, []);
    return HttpResponse.json(
      offers.filter((offer) => offer.listingId === params.id),
    );
  }),

  http.post("/api/listings/:id/offers", async ({ params, request }) => {
    await applyMockDelay(request);
    const listingId = String(params.id || "");
    const listing = loadListings().find(
      (item) => item._id === listingId || item.slug === listingId,
    );
    if (!listing) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      buyerName?: string;
      buyerEmail?: string;
      amount?: number | null;
      currency?: "USD" | "ETB";
      message?: string;
      type?: "offer" | "inquiry";
    };

    const type = body.type || (body.amount ? "offer" : "inquiry");
    if (type === "offer" && (!body.amount || Number(body.amount) <= 0)) {
      return HttpResponse.json(
        { message: "Enter a positive offer amount.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (type === "inquiry" && !String(body.message || "").trim()) {
      return HttpResponse.json(
        { message: "Please enter a message for the seller.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const offer: OfferRecord = {
      _id: `OFR-${Date.now().toString().slice(-6)}`,
      listingId: listing._id,
      listingName: listing.name,
      sellerId: listing.sellerId,
      buyerName: String(body.buyerName || "Marketplace Buyer").trim(),
      buyerEmail: String(body.buyerEmail || "buyer@example.com").trim().toLowerCase(),
      amount: body.amount ? Number(body.amount) : null,
      currency: body.currency === "ETB" ? "ETB" : "USD",
      message: String(body.message || "").trim(),
      type,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    const existing = readMockStore<OfferRecord[]>(API_STORAGE_KEYS.OFFERS, []);
    writeMockStore(API_STORAGE_KEYS.OFFERS, [offer, ...existing]);

    const amountUsd =
      offer.amount && offer.amount > 0
        ? convertCurrencyAmount(offer.amount, "USD", offer.currency)
        : null;
    upsertListingOfferIntoThread({
      listing,
      buyerName: offer.buyerName,
      buyerEmail: offer.buyerEmail,
      amountUsd,
      displayCurrency: offer.currency,
      displayAmount: offer.amount || 0,
      text: offer.message,
      type: offer.type,
    });

    return HttpResponse.json(offer, { status: 201 });
  }),

  http.post("/api/listings/:id/reveal-phone", async ({ params, request }) => {
    await applyMockDelay(request);
    const listingId = String(params.id || "");
    const listing = loadListings().find(
      (item) => item._id === listingId || item.slug === listingId,
    );
    if (!listing) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }
    const phone =
      (isContactSellerListing(listing) && listing.contactPhone) ||
      listing.seller?.phone ||
      "+251-911-000111";

    return HttpResponse.json({ listingId: listing._id, phone });
  }),

  http.get("/api/listings/:id/bookings", async ({ params, request }) => {
    await applyMockDelay(request);
    const bookings = readMockStore<BookingRecord[]>(
      API_STORAGE_KEYS.BOOKINGS,
      [],
    );
    return HttpResponse.json(
      bookings.filter((b) => b.listingId === params.id),
    );
  }),

  http.post("/api/listings/:id/bookings", async ({ params, request }) => {
    await applyMockDelay(request);
    const listingId = String(params.id || "");
    const listing = loadListings().find(
      (item) => item._id === listingId || item.slug === listingId,
    );
    if (!listing || !isBookingListing(listing)) {
      return HttpResponse.json(
        { message: "Service listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      slot?: string;
      serviceArea?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      notes?: string;
    };

    if (!String(body.slot || "").trim() || !String(body.serviceArea || "").trim()) {
      return HttpResponse.json(
        {
          message: "Select an available time slot and service area.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }
    if (!String(body.customerName || "").trim() || !String(body.customerPhone || "").trim()) {
      return HttpResponse.json(
        {
          message: "Your name and contact phone are required to book.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const record: BookingRecord = {
      _id: `BKG-${Date.now().toString().slice(-6)}`,
      listingId: listing._id,
      listingName: listing.name,
      sellerId: listing.sellerId,
      slot: String(body.slot).trim(),
      serviceArea: String(body.serviceArea).trim(),
      customerName: String(body.customerName).trim(),
      customerEmail: String(body.customerEmail || "guest@example.com").trim().toLowerCase(),
      customerPhone: String(body.customerPhone).trim(),
      notes: String(body.notes || "").trim(),
      quotedPrice: listing.price,
      currency: listing.currency || "USD",
      status: listing.pricingModel === "quote" ? "requested" : "confirmed",
      createdAt: new Date().toISOString(),
    };

    const existing = readMockStore<BookingRecord[]>(
      API_STORAGE_KEYS.BOOKINGS,
      [],
    );
    writeMockStore(API_STORAGE_KEYS.BOOKINGS, [record, ...existing]);
    return HttpResponse.json(record, { status: 201 });
  }),
];
