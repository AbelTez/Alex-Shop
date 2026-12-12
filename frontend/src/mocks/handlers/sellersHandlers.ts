import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import type { BookingRecord, OfferRecord } from "../../api/interactionsApi.ts";
import { getLocationOption } from "../../data/locations.ts";
import { getCommissionRateForCategory } from "../../data/sellers.ts";
import { FREE_PLAN_ACTIVE_LIMIT, isBoostCurrentlyActive } from "../../data/monetization.ts";
import type { EscrowStatus } from "../../types/chat.ts";
import type { CurrencyCode, Listing } from "../../types/listing.ts";
import type {
  SellerAccountType,
  SellerPayoutMethod,
  SellerProfile,
  SellerVerificationStatus,
  VendorSubOrder,
} from "../../types/seller.ts";
import { calculateSubOrderCommission } from "../../utils/checkoutHelpers.ts";
import {
  applyMockDelay,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import {
  appendModerationAudit,
  attachActiveBoostsToListings,
  computeSellerPayoutBalances,
  countActiveSellerListings,
  loadBoosts,
  loadCommissionRulesMap,
  loadInitialListingsWithDrafts,
  loadPayoutRequests,
  loadSellersList,
  saveSellersList,
} from "./monetizationStore.ts";
import { SEED_ORDERS, type OrderRecord } from "./ordersHandlers.ts";
import type { ReviewRecord } from "./reviewsHandlers.ts";

function loadSellers(): SellerProfile[] {
  return loadSellersList();
}

function saveSellers(sellers: SellerProfile[]): SellerProfile[] {
  return saveSellersList(sellers);
}

function loadListings(): Listing[] {
  return attachActiveBoostsToListings(loadInitialListingsWithDrafts());
}

function slugifyStoreName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function ensureSellerSubOrder(order: OrderRecord, sellerId: string): Array<VendorSubOrder & {
  parentOrderId: string;
  customerEmail: string;
  createdAt: string;
  parentEscrowStatus?: EscrowStatus;
  parentEscrowHeldAmount?: number;
  handoffVerifiedAt?: string;
  diasporaRecipient?: {
    recipientName: string;
    recipientPhone: string;
    recipientRelationship?: string;
    recipientCity: string;
    recipientSubCity?: string;
    recipientLandmark?: string;
    payerName?: string;
    settlementCurrency: CurrencyCode;
  };
}> {
  const diasporaRecipient = order.diasporaOrder?.enabled
    ? {
        recipientName: order.diasporaOrder.recipientName,
        recipientPhone: order.diasporaOrder.recipientPhone,
        recipientRelationship: order.diasporaOrder.recipientRelationship,
        recipientCity: order.diasporaOrder.recipientCity,
        recipientSubCity: order.diasporaOrder.recipientSubCity,
        recipientLandmark: order.diasporaOrder.recipientLandmark,
        payerName: order.diasporaOrder.payerName,
        settlementCurrency: order.diasporaOrder.settlementCurrency || "USD",
      }
    : undefined;

  if (Array.isArray(order.subOrders) && order.subOrders.length > 0) {
    return order.subOrders
      .filter((sub) => sub.sellerId === sellerId)
      .map((sub) => ({
        ...sub,
        parentOrderId: order._id,
        customerEmail: order.customerEmail,
        createdAt: order.createdAt,
        parentEscrowStatus: order.escrow?.status,
        parentEscrowHeldAmount: order.escrow?.heldAmount,
        handoffVerifiedAt: order.escrow?.handoffVerifiedAt,
        ...(diasporaRecipient ? { diasporaRecipient } : {}),
      }));
  }

  // Synthesize a fallback sub-order for seeded Phase 0 legacy orders belonging to seller-rabbit
  if (sellerId !== "seller-rabbit") return [];
  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount || 0);
  const discountedSubtotal = Math.max(0, Number((subtotal - discount).toFixed(2)));
  const commissionRate = getCommissionRateForCategory(
    "fashion",
    loadCommissionRulesMap(),
  );
  const { platformCommission, sellerNetPayout } = calculateSubOrderCommission(
    discountedSubtotal,
    commissionRate,
  );

  return [
    {
      _id: `SUB-${order._id}-RBT`,
      sellerId: "seller-rabbit",
      sellerName: "Rabbit Flagship",
      sellerSlug: "rabbit-flagship",
      status: order.status,
      trackingNumber: order.trackingNumber,
      items: (order.orderItems || []).map((item) => ({
        ...item,
        sellerId: "seller-rabbit",
        sellerName: "Rabbit Flagship",
      })),
      subtotal,
      discount,
      discountedSubtotal,
      shippingMethod: order.shippingMethod,
      shippingCost: Number(order.shippingCost || 0),
      tax: Number(order.tax || 0),
      commissionRate,
      platformCommission,
      sellerNetPayout,
      total: Number(order.totalPrice || 0),
      parentOrderId: order._id,
      customerEmail: order.customerEmail,
      createdAt: order.createdAt,
      parentEscrowStatus: order.escrow?.status,
      parentEscrowHeldAmount: order.escrow?.heldAmount,
      handoffVerifiedAt: order.escrow?.handoffVerifiedAt,
      ...(diasporaRecipient ? { diasporaRecipient } : {}),
    },
  ];
}

export const sellersHandlers = [
  http.get("/api/sellers", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const sellers = loadSellers();
    return HttpResponse.json(
      status
        ? sellers.filter((s) => s.verificationStatus === status)
        : sellers,
    );
  }),

  http.get("/api/sellers/by-user/:userId", async ({ params, request }) => {
    await applyMockDelay(request);
    const seller = loadSellers().find((s) => s.userId === params.userId) || null;
    return HttpResponse.json(seller);
  }),

  http.get("/api/sellers/:idOrSlug/dashboard", async ({ params, request }) => {
    await applyMockDelay(request);
    const seller = loadSellers().find(
      (s) => s._id === params.idOrSlug || s.slug === params.idOrSlug,
    );
    if (!seller) {
      return HttpResponse.json(
        { message: "Seller account not found", code: "SELLER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const sellerListings = loadListings().filter(
      (l) => l.sellerId === seller._id || l.seller?.id === seller._id,
    );
    const orders = readMockStore<OrderRecord[]>(
      API_STORAGE_KEYS.ORDERS,
      SEED_ORDERS,
    );
    const allOffers = readMockStore<OfferRecord[]>(API_STORAGE_KEYS.OFFERS, []);
    const allBookings = readMockStore<BookingRecord[]>(
      API_STORAGE_KEYS.BOOKINGS,
      [],
    );

    const subOrders = orders.flatMap((order) =>
      ensureSellerSubOrder(order, seller._id),
    );
    const offers = allOffers.filter((o) => o.sellerId === seller._id);
    const bookings = allBookings.filter((b) => b.sellerId === seller._id);

    const nonCancelledSubs = subOrders.filter(
      (s) => s.status !== "Cancelled" && s.status !== "Refunded",
    );
    const grossSales = Number(
      nonCancelledSubs
        .reduce((acc, s) => acc + s.discountedSubtotal, 0)
        .toFixed(2),
    );
    const totalCommission = Number(
      nonCancelledSubs
        .reduce((acc, s) => acc + s.platformCommission, 0)
        .toFixed(2),
    );
    const netEarnings = Number((grossSales - totalCommission).toFixed(2));

    const publishedCount = sellerListings.filter(
      (l) => l.status === "published",
    ).length;
    const draftCount = sellerListings.filter((l) => l.status !== "published").length;

    const allBoosts = loadBoosts();
    const activeBoosts = allBoosts.filter(
      (b) =>
        b.sellerId === seller._id &&
        b.status === "active" &&
        isBoostCurrentlyActive({
          boostId: b._id,
          tier: b.tier,
          label: b.tier,
          startsAt: b.startsAt,
          expiresAt: b.expiresAt,
        }),
    );

    const { paidOutAmount, pendingPayoutAmount, availableBalance, sellerPayouts } =
      computeSellerPayoutBalances(seller._id, netEarnings, loadPayoutRequests());

    const planTier = seller.planTier || "free";
    const activeListingCount = countActiveSellerListings(sellerListings, seller._id);
    const activeListingLimit = planTier === "pro" ? null : FREE_PLAN_ACTIVE_LIMIT;

    return HttpResponse.json({
      seller,
      listings: sellerListings,
      subOrders,
      offers,
      bookings,
      metrics: {
        publishedCount,
        draftCount,
        totalViews: seller.stats?.views ?? sellerListings.length * 145,
        totalSaves: seller.stats?.saves ?? sellerListings.length * 18,
        totalContacts: (seller.stats?.contacts ?? 0) + offers.length,
        bookingCount: bookings.length,
        grossSales,
        totalCommission,
        netEarnings,
      },
      payoutSummary: {
        netEarnings,
        paidOutAmount,
        pendingPayoutAmount,
        availableBalance,
      },
      payoutRequests: sellerPayouts,
      activeBoosts,
      planUsage: {
        planTier,
        activeListingCount,
        activeListingLimit,
        remainingSlots:
          activeListingLimit === null
            ? null
            : Math.max(0, activeListingLimit - activeListingCount),
      },
    });
  }),

  http.get("/api/sellers/:idOrSlug", async ({ params, request }) => {
    await applyMockDelay(request);
    const seller = loadSellers().find(
      (s) => s._id === params.idOrSlug || s.slug === params.idOrSlug,
    );
    if (!seller) {
      return HttpResponse.json(
        { message: "Storefront not found", code: "SELLER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const publishedSellerListings = loadListings().filter(
      (l) =>
        l.status === "published" &&
        (l.sellerId === seller._id || l.seller?.id === seller._id),
    );
    const goods = publishedSellerListings.filter(
      (l) => l.fulfillmentType !== "booking",
    );
    const services = publishedSellerListings.filter(
      (l) => l.fulfillmentType === "booking",
    );

    const sellerListingIds = new Set(publishedSellerListings.map((l) => l._id));
    const allReviews = readMockStore<ReviewRecord[]>(
      API_STORAGE_KEYS.REVIEWS,
      [],
    );
    const reviews = allReviews.filter(
      (r) => sellerListingIds.has(r.productId) && r.status === "approved",
    );

    const orders = readMockStore<OrderRecord[]>(
      API_STORAGE_KEYS.ORDERS,
      SEED_ORDERS,
    );
    const ordersCompleted = orders.flatMap((o) =>
      ensureSellerSubOrder(o, seller._id),
    ).length;

    return HttpResponse.json({
      seller,
      goods,
      services,
      reviews,
      ordersCompleted,
    });
  }),

  http.post("/api/sellers/apply", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      userId: string;
      ownerName: string;
      storeName: string;
      accountType: SellerAccountType;
      businessTin?: string;
      bio: string;
      tagline?: string;
      coverImageUrl?: string;
      city: string;
      phone: string;
      payoutMethod: SellerPayoutMethod;
      submitForReview?: boolean;
    };

    if (!body.userId) {
      return HttpResponse.json(
        { message: "Sign in to create a seller store.", code: "UNAUTHORIZED" },
        { status: 401 },
      );
    }
    if (!String(body.storeName || "").trim() || !String(body.bio || "").trim()) {
      return HttpResponse.json(
        {
          message: "Store name and description bio are required.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }
    if (!body.payoutMethod?.accountNumber?.trim()) {
      return HttpResponse.json(
        {
          message: "Payout account details are required.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const sellers = loadSellers();
    const existingIdx = sellers.findIndex((s) => s.userId === body.userId);
    const baseSlug = slugifyStoreName(body.storeName);
    const uniqueSlug = sellers.some(
      (s, i) => s.slug === baseSlug && i !== existingIdx,
    )
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const loc = getLocationOption(body.city);
    const nextStatus: SellerVerificationStatus = body.submitForReview
      ? "pending_review"
      : "draft";

    const nextProfile: SellerProfile = {
      _id: existingIdx !== -1 ? sellers[existingIdx]._id : `seller-${Date.now()}`,
      userId: body.userId,
      slug: uniqueSlug,
      storeName: body.storeName.trim(),
      ownerName: String(body.ownerName || "Marketplace Seller").trim(),
      accountType: body.accountType === "business" ? "business" : "individual",
      businessTin: body.businessTin?.trim(),
      bio: body.bio.trim(),
      tagline: body.tagline?.trim(),
      coverImageUrl:
        body.coverImageUrl?.trim() ||
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80",
      city: loc.city || "Addis Ababa",
      subCity: loc.subCity,
      responseTime: "Usually replies in < 1h",
      phone: String(body.phone || "+251-911-000000").trim(),
      rating: existingIdx !== -1 ? sellers[existingIdx].rating : 5.0,
      numReviews: existingIdx !== -1 ? sellers[existingIdx].numReviews : 0,
      joinedAt:
        existingIdx !== -1
          ? sellers[existingIdx].joinedAt
          : new Date().toISOString(),
      verificationStatus: nextStatus,
      verificationReason:
        nextStatus === "pending_review"
          ? "Submitted for KYC and store payout review."
          : "Draft saved — complete details and submit for verification.",
      planTier: existingIdx !== -1 ? sellers[existingIdx].planTier || "free" : "free",
      planBillingCycle:
        existingIdx !== -1 ? sellers[existingIdx].planBillingCycle : undefined,
      planStartedAt:
        existingIdx !== -1 ? sellers[existingIdx].planStartedAt : undefined,
      payoutMethod: body.payoutMethod,
      stats:
        existingIdx !== -1
          ? sellers[existingIdx].stats
          : { views: 0, saves: 0, contacts: 0 },
    };

    const nextSellers = [...sellers];
    if (existingIdx !== -1) {
      nextSellers[existingIdx] = nextProfile;
    } else {
      nextSellers.unshift(nextProfile);
    }
    saveSellers(nextSellers);
    return HttpResponse.json(nextProfile, { status: existingIdx !== -1 ? 200 : 201 });
  }),

  http.patch("/api/sellers/:id/verification", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      status: SellerVerificationStatus;
      reason?: string;
    };
    const sellers = loadSellers();
    const idx = sellers.findIndex((s) => s._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Seller not found", code: "SELLER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const updated: SellerProfile = {
      ...sellers[idx],
      verificationStatus: body.status,
      verificationReason:
        body.reason ||
        (body.status === "verified"
          ? "Store identity and payout verified."
          : body.status === "rejected"
            ? "Missing ID or payout account mismatch — please revise and resubmit."
            : "Submitted for review."),
    };
    const next = [...sellers];
    next[idx] = updated;
    saveSellers(next);

    appendModerationAudit({
      targetType: "seller",
      targetId: updated._id,
      targetName: updated.storeName,
      sellerId: updated._id,
      sellerName: updated.storeName,
      action: body.status === "rejected" ? "reject_seller" : "approve_seller",
      previousStatus: sellers[idx].verificationStatus,
      nextStatus: body.status,
      reason: updated.verificationReason || "Verification status updated",
      actorName: "Store Admin",
    });

    // Sync verified status onto listings owned by this seller
    const listings = loadListings();
    const updatedListings = listings.map((item) =>
      item.sellerId === updated._id
        ? {
            ...item,
            seller: {
              ...(item.seller || {
                id: updated._id,
                name: updated.ownerName,
                storeName: updated.storeName,
              }),
              storeName: updated.storeName,
              slug: updated.slug,
              city: updated.city,
              verified: updated.verificationStatus === "verified",
              rating: updated.rating,
              responseTime: updated.responseTime,
            },
          }
        : item,
    );
    writeMockStore(API_STORAGE_KEYS.LISTINGS, updatedListings);

    return HttpResponse.json(updated);
  }),
];
