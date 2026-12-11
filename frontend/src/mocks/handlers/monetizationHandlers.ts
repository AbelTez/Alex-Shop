import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import {
  calculateBoostQuote,
  calculatePlanUpgradeQuote,
} from "../../data/monetization.ts";
import { getCommissionRateForCategory } from "../../data/sellers.ts";
import { getCategoryById } from "../../data/taxonomy.ts";
import type {
  BoostPurchaseRecord,
  BoostTier,
  PayoutRequestRecord,
  PayoutStatus,
  SellerPlanBillingCycle,
  SubscriptionRecord,
} from "../../types/monetization.ts";
import { calculateSubOrderCommission } from "../../utils/checkoutHelpers.ts";
import {
  applyMockDelay,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import {
  attachActiveBoostsToListings,
  computePlatformRevenueMetrics,
  computeSellerPayoutBalances,
  getCommissionRuleItems,
  loadBoosts,
  loadCommissionRulesMap,
  loadInitialListingsWithDrafts,
  loadPayoutRequests,
  loadSellersList,
  loadSubscriptions,
  saveBoosts,
  saveCommissionRulesMap,
  savePayoutRequests,
  saveSellersList,
  saveSubscriptions,
} from "./monetizationStore.ts";
import { SEED_ORDERS, type OrderRecord } from "./ordersHandlers.ts";

function computeSellerNetEarnings(
  sellerId: string,
  orders: OrderRecord[],
  rulesMap: Record<string, number>,
): number {
  let netTotal = 0;

  for (const order of orders) {
    if (order.status === "Cancelled" || order.status === "Refunded") continue;

    if (Array.isArray(order.subOrders) && order.subOrders.length > 0) {
      for (const sub of order.subOrders) {
        if (
          sub.sellerId === sellerId &&
          sub.status !== "Cancelled" &&
          sub.status !== "Refunded"
        ) {
          netTotal += Number(sub.sellerNetPayout || 0);
        }
      }
      continue;
    }

    if (sellerId === "seller-rabbit") {
      const discountedSubtotal = Math.max(
        0,
        Number(order.subtotal || 0) - Number(order.discount || 0),
      );
      const rate = getCommissionRateForCategory("fashion", rulesMap);
      const { sellerNetPayout } = calculateSubOrderCommission(
        discountedSubtotal,
        rate,
      );
      netTotal += sellerNetPayout;
    }
  }

  return Number(netTotal.toFixed(2));
}

export const monetizationHandlers = [
  http.get("/api/monetization/dashboard", async ({ request }) => {
    await applyMockDelay(request);
    const orders = readMockStore<OrderRecord[]>(
      API_STORAGE_KEYS.ORDERS,
      SEED_ORDERS,
    );
    const boosts = loadBoosts();
    const subscriptions = loadSubscriptions();
    const payouts = loadPayoutRequests();
    const sellers = loadSellersList();
    const rulesMap = loadCommissionRulesMap();

    return HttpResponse.json({
      revenue: computePlatformRevenueMetrics(
        orders,
        boosts,
        subscriptions,
        payouts,
        sellers,
        rulesMap,
      ),
      commissionRules: getCommissionRuleItems(rulesMap),
      boosts,
      subscriptions,
      payouts,
    });
  }),

  http.get("/api/monetization/commission-rules", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(getCommissionRuleItems());
  }),

  http.patch(
    "/api/monetization/commission-rules/:categoryId",
    async ({ params, request }) => {
      await applyMockDelay(request);
      const categoryId = String(params.categoryId || "").toLowerCase();
      const catNode = getCategoryById(categoryId);
      if (!catNode) {
        return HttpResponse.json(
          { message: "Unknown category", code: "CATEGORY_NOT_FOUND" },
          { status: 404 },
        );
      }

      const body = (await request.json()) as { rate?: number };
      const nextRate = Number(body?.rate);
      if (!Number.isFinite(nextRate) || nextRate < 0 || nextRate > 0.5) {
        return HttpResponse.json(
          {
            message: "Commission rate must be between 0% and 50%",
            code: "VALIDATION_ERROR",
          },
          { status: 400 },
        );
      }

      const existing = loadCommissionRulesMap();
      const nextMap = {
        ...existing,
        [catNode.id]: Number(nextRate.toFixed(4)),
      };
      saveCommissionRulesMap(nextMap);

      return HttpResponse.json(getCommissionRuleItems(nextMap));
    },
  ),

  http.get("/api/monetization/boosts", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(loadBoosts());
  }),

  http.post("/api/monetization/boosts", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      listingId?: string;
      tier?: BoostTier;
      durationDays?: number;
      paymentMethod?: BoostPurchaseRecord["paymentMethod"];
    };

    const listings = loadInitialListingsWithDrafts();
    const idx = listings.findIndex((item) => item._id === body.listingId);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const tier: BoostTier =
      body.tier === "urgent" ||
      body.tier === "top_ad" ||
      body.tier === "vip_spotlight"
        ? body.tier
        : "top_ad";

    const targetListing = listings[idx];
    const sellers = loadSellersList();
    const seller = sellers.find((s) => s._id === targetListing.sellerId);
    const sellerPlan = seller?.planTier || "free";

    const quote = calculateBoostQuote(
      tier,
      Number(body.durationDays || 7),
      sellerPlan,
    );

    const newBoost: BoostPurchaseRecord = {
      _id: `bst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      listingId: targetListing._id,
      listingName: targetListing.name,
      categoryId: targetListing.categoryId,
      sellerId: targetListing.sellerId,
      sellerName:
        seller?.storeName || targetListing.seller?.storeName || "Rabbit Store",
      tier,
      durationDays: Number(body.durationDays || 7),
      basePriceUsd: quote.basePriceUsd,
      discountUsd: quote.discountUsd,
      amountPaid: quote.finalPriceUsd,
      paymentMethod: body.paymentMethod || "Telebirr",
      status: "active",
      projectedViewsMin: quote.projectedViewsMin,
      projectedViewsMax: quote.projectedViewsMax,
      startsAt: quote.startsAt,
      expiresAt: quote.expiresAt,
      createdAt: quote.startsAt,
    };

    const nextBoosts = [newBoost, ...loadBoosts()];
    saveBoosts(nextBoosts);

    const nextListings = attachActiveBoostsToListings(listings, nextBoosts);
    writeMockStore(API_STORAGE_KEYS.LISTINGS, nextListings);

    const updatedListing = nextListings.find((l) => l._id === targetListing._id);
    return HttpResponse.json(
      { boost: newBoost, listing: updatedListing },
      { status: 201 },
    );
  }),

  http.post(
    "/api/monetization/subscriptions/upgrade",
    async ({ request }) => {
      await applyMockDelay(request);
      const body = (await request.json()) as {
        sellerId?: string;
        billingCycle?: SellerPlanBillingCycle;
        paymentMethod?: SubscriptionRecord["paymentMethod"];
      };

      const sellers = loadSellersList();
      const idx = sellers.findIndex((s) => s._id === body.sellerId);
      if (idx === -1) {
        return HttpResponse.json(
          { message: "Seller account not found", code: "SELLER_NOT_FOUND" },
          { status: 404 },
        );
      }

      const billingCycle: SellerPlanBillingCycle =
        body.billingCycle === "annual" ? "annual" : "monthly";
      const quote = calculatePlanUpgradeQuote(billingCycle);
      const startedAt = new Date();
      const renewsAt = new Date(
        startedAt.getTime() +
          (billingCycle === "annual" ? 365 : 30) * 24 * 60 * 60 * 1000,
      );

      const currentSeller = sellers[idx];
      const updatedSeller = {
        ...currentSeller,
        planTier: "pro" as const,
        planBillingCycle: billingCycle,
        planStartedAt: startedAt.toISOString(),
      };
      const nextSellers = [...sellers];
      nextSellers[idx] = updatedSeller;
      saveSellersList(nextSellers);

      const subscription: SubscriptionRecord = {
        _id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sellerId: updatedSeller._id,
        sellerName: updatedSeller.storeName,
        planTier: "pro",
        billingCycle,
        amountPaid: quote.amountUsd,
        paymentMethod: body.paymentMethod || "Telebirr",
        status: "active",
        startedAt: startedAt.toISOString(),
        renewsAt: renewsAt.toISOString(),
      };

      const subs = [subscription, ...loadSubscriptions()];
      saveSubscriptions(subs);

      return HttpResponse.json(
        { seller: updatedSeller, subscription },
        { status: 201 },
      );
    },
  ),

  http.get("/api/monetization/payouts", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const sellerId = url.searchParams.get("sellerId");
    const payouts = loadPayoutRequests();
    return HttpResponse.json(
      sellerId ? payouts.filter((p) => p.sellerId === sellerId) : payouts,
    );
  }),

  http.post("/api/monetization/payouts", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      sellerId?: string;
      amount?: number;
      note?: string;
    };

    const sellers = loadSellersList();
    const seller = sellers.find((s) => s._id === body.sellerId);
    if (!seller) {
      return HttpResponse.json(
        { message: "Seller account not found", code: "SELLER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return HttpResponse.json(
        { message: "Enter a withdrawal amount greater than $0.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const orders = readMockStore<OrderRecord[]>(
      API_STORAGE_KEYS.ORDERS,
      SEED_ORDERS,
    );
    const netEarnings = computeSellerNetEarnings(
      seller._id,
      orders,
      loadCommissionRulesMap(),
    );
    const payouts = loadPayoutRequests();
    const { availableBalance } = computeSellerPayoutBalances(
      seller._id,
      netEarnings,
      payouts,
    );

    if (amount > availableBalance + 0.001) {
      return HttpResponse.json(
        {
          message: `Requested amount ($${amount.toFixed(2)}) exceeds available balance ($${availableBalance.toFixed(2)}).`,
          code: "INSUFFICIENT_BALANCE",
        },
        { status: 409 },
      );
    }

    const record: PayoutRequestRecord = {
      _id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sellerId: seller._id,
      sellerName: seller.storeName,
      sellerSlug: seller.slug,
      amount: Number(amount.toFixed(2)),
      methodType: seller.payoutMethod.type,
      accountName: seller.payoutMethod.accountName,
      accountNumber: seller.payoutMethod.accountNumber,
      bankName: seller.payoutMethod.bankName,
      status: "pending",
      requestedAt: new Date().toISOString(),
      adminNote: body.note?.trim(),
    };

    savePayoutRequests([record, ...payouts]);
    return HttpResponse.json(record, { status: 201 });
  }),

  http.patch("/api/monetization/payouts/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      status?: PayoutStatus;
      adminNote?: string;
      payoutReference?: string;
    };

    const payouts = loadPayoutRequests();
    const idx = payouts.findIndex((p) => p._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Payout request not found", code: "PAYOUT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const nextStatus: PayoutStatus =
      body.status === "approved" ||
      body.status === "paid" ||
      body.status === "rejected" ||
      body.status === "pending"
        ? body.status
        : "paid";

    if (nextStatus === "rejected" && !String(body.adminNote || "").trim()) {
      return HttpResponse.json(
        { message: "Provide a note explaining payout rejection.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const updated: PayoutRequestRecord = {
      ...payouts[idx],
      status: nextStatus,
      processedAt: new Date().toISOString(),
      adminNote: body.adminNote?.trim() || payouts[idx].adminNote,
      payoutReference:
        body.payoutReference?.trim() ||
        (nextStatus === "paid"
          ? payouts[idx].payoutReference || `TX-${Date.now().toString().slice(-6)}`
          : payouts[idx].payoutReference),
    };

    const next = [...payouts];
    next[idx] = updated;
    savePayoutRequests(next);
    return HttpResponse.json(updated);
  }),
];
