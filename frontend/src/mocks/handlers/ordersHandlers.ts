import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { buildInitialEscrowRecord } from "../../data/chatSeeds.ts";
import { SEED_LISTINGS } from "../../data/listings.ts";
import type { BookingRecord } from "../../api/interactionsApi.ts";
import {
  SEED_BUYER_REQUESTS,
  SEED_SELLER_QUOTES,
} from "../../data/requestSeeds.ts";
import type { ChatThread, EscrowRecord } from "../../types/chat.ts";
import {
  isBookingListing,
  isBuyNowListing,
  type Listing,
  type ServiceBookingCartMeta,
} from "../../types/listing.ts";
import type { BuyerRequest, SellerQuote } from "../../types/request.ts";
import type { VendorSubOrder } from "../../types/seller.ts";
import {
  buildDiasporaShippingAddress,
  buildPersistedSubOrders,
  splitCheckoutBySeller,
  validateDiasporaRecipient,
  type DiasporaRecipientDetails,
} from "../../utils/checkoutHelpers.ts";
import { CURRENT_TAB_ID, publishChatEvent } from "../../utils/chatTransport.ts";
import { getVariants } from "../../utils/listingHelpers.ts";
import { parseEscrowHandoffInput } from "../../utils/qrSvg.ts";
import {
  applyMockDelay,
  normalizeListingRecord,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import { loadChatThreads, saveChatThreads } from "./chatHandlers.ts";
import { loadCommissionRulesMap } from "./monetizationStore.ts";

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  image: string;
  sellerId?: string;
  sellerName?: string;
  sellerSlug?: string;
  categoryId?: string;
  itemType?: "product" | "service_booking";
  serviceBooking?: ServiceBookingCartMeta;
}

export interface OrderRecord {
  _id: string;
  userId?: string;
  customerEmail: string;
  createdAt: string;
  status: string;
  isPaid: boolean;
  paidAt?: string;
  isDelivered: boolean;
  deliveredAt?: string;
  paymentMethod: string;
  shippingMethod: string;
  shippingMethodId?: "standard" | "express" | string;
  trackingNumber: string;
  shippingAddress: {
    firstName: string;
    lastName: string;
    address: string;
    city: string;
    subCity?: string;
    postalCode: string;
    country: string;
    phone?: string;
  };
  settlementCurrency?: "USD" | "ETB";
  diasporaOrder?: DiasporaRecipientDetails;
  orderItems: OrderLineItem[];
  subOrders?: VendorSubOrder[];
  linkedBookings?: BookingRecord[];
  totalPlatformCommission?: number;
  escrow?: EscrowRecord;
  acceptedOffer?: {
    threadId: string;
    offerId: string;
    listingId: string;
    agreedPriceUsd: number;
  };
  acceptedQuote?: {
    requestId: string;
    quoteId: string;
    requestTitle?: string;
    agreedPriceUsd?: number;
    sellerId?: string;
    sellerName?: string;
  };
  subtotal: number;
  discount: number;
  shippingCost: number;
  tax: number;
  totalPrice: number;
  refundedAmount: number;
  cancellationReason?: string;
  cancelledAt?: string;
  returnRequest: null | {
    status: string;
    reason: string;
    requestedAt: string;
    rmaCode: string;
    carrier: string;
  };
}

export const SEED_ORDERS: OrderRecord[] = [
  {
    _id: "ORD-100241",
    userId: "usr-customer-1",
    customerEmail: "guest@example.com",
    createdAt: "2026-11-26T14:20:00.000Z",
    status: "Delivered",
    isPaid: true,
    paidAt: "2026-11-26T14:21:00.000Z",
    isDelivered: true,
    deliveredAt: "2026-12-01T11:05:00.000Z",
    paymentMethod: "PayPal",
    shippingMethod: "Standard Shipping",
    trackingNumber: "TRK-99482019",
    shippingAddress: {
      firstName: "Guest",
      lastName: "Shopper",
      address: "123 Main St",
      city: "New York",
      postalCode: "10001",
      country: "United States",
      phone: "+1-555-0101",
    },
    orderItems: [
      {
        productId: "prod-001",
        sku: "UT-BMB-BLK-M",
        name: "Urban Tailored Bomber Jacket",
        size: "M",
        color: "Black",
        quantity: 1,
        price: 120,
        image:
          "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
      },
    ],
    subtotal: 120,
    discount: 0,
    shippingCost: 0,
    tax: 9.6,
    totalPrice: 129.6,
    refundedAmount: 0,
    returnRequest: null,
    escrow: {
      status: "released",
      heldAmount: 129.6,
      currency: "USD",
      heldAt: "2026-11-26T14:21:00.000Z",
      autoReleaseAt: "2026-12-03T14:21:00.000Z",
      releasedAt: "2026-12-01T11:05:00.000Z",
      timeline: [
        {
          id: "esc-seed-100241-hold",
          timestamp: "2026-11-26T14:21:00.000Z",
          status: "held",
          actor: "Rabbit Escrow",
          note: "Payment captured and held in escrow awaiting delivery.",
        },
        {
          id: "esc-seed-100241-rel",
          timestamp: "2026-12-01T11:05:00.000Z",
          status: "released",
          actor: "Guest Shopper",
          note: "Delivery confirmed — escrow funds released to Rabbit Flagship.",
        },
      ],
    },
  },
  {
    _id: "ORD-100242",
    userId: "usr-customer-1",
    customerEmail: "guest@example.com",
    createdAt: "2026-12-06T09:15:00.000Z",
    status: "Shipped",
    isPaid: true,
    paidAt: "2026-12-06T09:16:00.000Z",
    isDelivered: false,
    paymentMethod: "Card",
    shippingMethod: "Express Shipping",
    trackingNumber: "TRK-77310482",
    shippingAddress: {
      firstName: "Guest",
      lastName: "Shopper",
      address: "456 Bole Road",
      city: "Addis Ababa",
      postalCode: "1000",
      country: "Ethiopia",
      phone: "+251-911-000000",
    },
    orderItems: [
      {
        productId: "prod-005",
        sku: "DC-JNS-BLU-M",
        name: "Selvedge Straight Denim Jeans",
        size: "M",
        color: "Blue",
        quantity: 1,
        price: 95,
        image:
          "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
      },
    ],
    subtotal: 95,
    discount: 0,
    shippingCost: 15,
    tax: 7.6,
    totalPrice: 117.6,
    refundedAmount: 0,
    returnRequest: null,
    escrow: {
      status: "held",
      heldAmount: 117.6,
      currency: "USD",
      heldAt: "2026-12-06T09:16:00.000Z",
      autoReleaseAt: "2026-12-13T09:16:00.000Z",
      handoffPin: "482913",
      handoffToken: "RABBIT-HANDOFF:ORD-100242:482913",
      timeline: [
        {
          id: "esc-seed-100242-hold",
          timestamp: "2026-12-06T09:16:00.000Z",
          status: "held",
          actor: "Rabbit Escrow",
          note: "Payment held in escrow while shipment TRK-77310482 is in transit.",
        },
      ],
    },
  },
];

function loadOrders(): OrderRecord[] {
  return readMockStore<OrderRecord[]>(API_STORAGE_KEYS.ORDERS, SEED_ORDERS);
}

function saveOrders(orders: OrderRecord[]): OrderRecord[] {
  return writeMockStore(API_STORAGE_KEYS.ORDERS, orders);
}

function generateUniqueOrderId(existingOrders: OrderRecord[] = []): string {
  const taken = new Set(existingOrders.map((order) => order._id));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const stamp = Date.now().toString().slice(-6);
    const suffix = Math.floor(10 + Math.random() * 90);
    const candidate = `ORD-${stamp}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }

  let fallback = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  while (taken.has(fallback)) {
    fallback = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return fallback;
}

export const ordersHandlers = [
  http.get("/api/orders", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const email = url.searchParams.get("email") || "";
    const status = url.searchParams.get("status") || "";
    const query = (url.searchParams.get("search") || "").trim().toLowerCase();

    const filtered = loadOrders().filter((order) => {
      if (email && order.customerEmail.toLowerCase() !== email.toLowerCase()) {
        return false;
      }
      if (status && order.status.toLowerCase() !== status.toLowerCase()) {
        return false;
      }
      if (query) {
        const hay =
          `${order._id} ${order.customerEmail} ${order.shippingAddress?.firstName || ""} ${order.shippingAddress?.lastName || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return HttpResponse.json(filtered);
  }),

  http.get("/api/orders/check-purchase", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const normalizedEmail = (url.searchParams.get("email") || "").trim().toLowerCase();
    const productId = url.searchParams.get("productId") || "";
    if (!normalizedEmail || !productId) {
      return HttpResponse.json({ hasPurchased: false });
    }
    const hasPurchased = loadOrders().some(
      (order) =>
        order.customerEmail?.toLowerCase() === normalizedEmail &&
        order.status !== "Cancelled" &&
        (order.orderItems || []).some((item) => item.productId === productId),
    );
    return HttpResponse.json({ hasPurchased });
  }),

  http.get("/api/orders/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const order = loadOrders().find((item) => item._id === params.id);
    if (!order) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }
    return HttpResponse.json(order);
  }),

  http.post("/api/orders", async ({ request }) => {
    await applyMockDelay(request);
    const payload = (await request.json()) as Partial<OrderRecord>;

    if (!Array.isArray(payload?.orderItems) || payload.orderItems.length === 0) {
      return HttpResponse.json(
        { message: "Order must contain at least one item", code: "EMPTY_ORDER" },
        { status: 400 },
      );
    }

    const rawListings = readMockStore<unknown[]>(
      API_STORAGE_KEYS.LISTINGS,
      SEED_LISTINGS,
    );
    const updatedListings: Listing[] = rawListings.map(normalizeListingRecord);
    const logs = readMockStore<Array<Record<string, unknown>>>(
      API_STORAGE_KEYS.INVENTORY_LOGS,
      [],
    );
    const newLogs: Array<Record<string, unknown>> = [];

    const acceptedOfferRef = payload.acceptedOffer;
    let verifiedOfferThreads: ChatThread[] | null = null;
    if (acceptedOfferRef?.threadId && acceptedOfferRef?.offerId) {
      verifiedOfferThreads = loadChatThreads();
      const targetThread = verifiedOfferThreads.find(
        (t) => t._id === acceptedOfferRef.threadId,
      );
      const targetMsg = targetThread?.messages.find(
        (m) => m.offer?.offerId === acceptedOfferRef.offerId,
      );
      if (!targetThread || !targetMsg?.offer) {
        return HttpResponse.json(
          { message: "Accepted offer was not found.", code: "OFFER_NOT_FOUND" },
          { status: 404 },
        );
      }
      if (targetMsg.offer.status === "paid" || targetThread.linkedOrderId) {
        return HttpResponse.json(
          {
            message: "This agreed offer has already been paid.",
            code: "OFFER_ALREADY_PAID",
          },
          { status: 409 },
        );
      }
      if (targetMsg.offer.status !== "accepted") {
        return HttpResponse.json(
          {
            message: "Offer must be accepted by seller before checkout.",
            code: "INVALID_OFFER_STATE",
          },
          { status: 409 },
        );
      }
    }

    const acceptedQuoteRef = payload.acceptedQuote;
    let verifiedRequests: BuyerRequest[] | null = null;
    let verifiedQuotes: SellerQuote[] | null = null;
    if (acceptedQuoteRef?.requestId && acceptedQuoteRef?.quoteId) {
      verifiedRequests = readMockStore<BuyerRequest[]>(
        API_STORAGE_KEYS.BUYER_REQUESTS,
        SEED_BUYER_REQUESTS,
      );
      verifiedQuotes = readMockStore<SellerQuote[]>(
        API_STORAGE_KEYS.SELLER_QUOTES,
        SEED_SELLER_QUOTES,
      );
      const targetReq = verifiedRequests.find(
        (r) => r._id === acceptedQuoteRef.requestId,
      );
      const targetQuote = verifiedQuotes.find(
        (q) =>
          q._id === acceptedQuoteRef.quoteId &&
          q.requestId === acceptedQuoteRef.requestId,
      );
      if (!targetReq) {
        return HttpResponse.json(
          { message: "Buyer request not found.", code: "REQUEST_NOT_FOUND" },
          { status: 404 },
        );
      }
      if (!targetQuote) {
        return HttpResponse.json(
          { message: "Seller quote not found.", code: "QUOTE_NOT_FOUND" },
          { status: 404 },
        );
      }
      if (targetQuote.status === "paid" || targetQuote.orderId) {
        return HttpResponse.json(
          {
            message: "This quote has already been paid.",
            code: "OFFER_ALREADY_PAID",
          },
          { status: 409 },
        );
      }
      if (targetQuote.status !== "accepted") {
        return HttpResponse.json(
          {
            message: "Only an accepted quote can be paid.",
            code: "QUOTE_NOT_ACCEPTED",
          },
          { status: 409 },
        );
      }
    }

    if (
      !payload?.customerEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.customerEmail)
    ) {
      return HttpResponse.json(
        { message: "Valid customer email is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const diasporaCheck = payload.diasporaOrder?.enabled
      ? validateDiasporaRecipient(payload.diasporaOrder)
      : { isValid: true, errors: {}, normalized: null };
    if (!diasporaCheck.isValid) {
      const firstErr =
        Object.values(diasporaCheck.errors)[0] ||
        "Valid Ethiopian recipient details are required for Diaspora Mode.";
      return HttpResponse.json(
        {
          message: firstErr,
          code: "VALIDATION_ERROR",
          details: diasporaCheck.errors,
        },
        { status: 400 },
      );
    }

    const stagedBookings: Array<{
      item: OrderLineItem;
      serviceListing: Listing;
    }> = [];

    for (const item of payload.orderItems) {
      const isAcceptedQuoteItem =
        Boolean(acceptedQuoteRef) &&
        (item.sku === `QUOTE-${acceptedQuoteRef?.quoteId}` ||
          item.productId === acceptedQuoteRef?.requestId);
      if (isAcceptedQuoteItem) {
        continue;
      }

      const pIdx = updatedListings.findIndex((p) => p._id === item.productId);
      if (pIdx === -1 || updatedListings[pIdx].status !== "published") {
        return HttpResponse.json(
          {
            message: `Product ${item.name} is no longer available`,
            code: "PRODUCT_NOT_FOUND",
          },
          { status: 404 },
        );
      }

      const listing = updatedListings[pIdx];
      if (item.itemType === "service_booking") {
        if (!isBookingListing(listing)) {
          return HttpResponse.json(
            {
              message: `${item.name} is not bookable`,
              code: "VALIDATION_ERROR",
            },
            { status: 400 },
          );
        }
        stagedBookings.push({ item, serviceListing: listing });
        continue;
      }

      const isAgreedOfferItem =
        Boolean(acceptedOfferRef) &&
        acceptedOfferRef?.listingId === listing._id;

      if (!isBuyNowListing(listing)) {
        if (!isAgreedOfferItem) {
          return HttpResponse.json(
            {
              message: `${item.name} is not eligible for cart checkout`,
              code: "VALIDATION_ERROR",
            },
            { status: 400 },
          );
        }
        continue;
      }

      const variants = [...getVariants(listing)];
      const vIdx = variants.findIndex((v) => v.sku === item.sku);
      if (vIdx === -1 && isAgreedOfferItem && variants.length > 0) {
        // Fallback to first available variant for agreed offer item on buy_now listing
        continue;
      }
      if (vIdx === -1) {
        return HttpResponse.json(
          { message: `Variant ${item.sku} not found`, code: "VARIANT_NOT_FOUND" },
          { status: 404 },
        );
      }

      if (variants[vIdx].stock < item.quantity) {
        return HttpResponse.json(
          {
            message: `Only ${variants[vIdx].stock} left for ${item.name} (${item.size}/${item.color})`,
            code: "INSUFFICIENT_STOCK",
          },
          { status: 409 },
        );
      }

      const prevStock = variants[vIdx].stock;
      const nextStock = prevStock - item.quantity;
      variants[vIdx] = { ...variants[vIdx], stock: nextStock };
      updatedListings[pIdx] = { ...listing, variants };

      newLogs.push({
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        productId: listing._id,
        productName: listing.name,
        sku: item.sku,
        delta: -item.quantity,
        previousStock: prevStock,
        newStock: nextStock,
        reason: "order_placed",
      });
    }

    const resolvedShippingAddress: OrderRecord["shippingAddress"] =
      diasporaCheck.normalized
        ? {
            firstName: "",
            lastName: "",
            address: "",
            city: "",
            postalCode: "1000",
            country: "Ethiopia",
            ...buildDiasporaShippingAddress(diasporaCheck.normalized),
          }
        : {
            firstName: "",
            lastName: "",
            address: "",
            city: "",
            postalCode: "",
            country: "",
            ...(payload.shippingAddress || {}),
          };

    const orders = loadOrders();
    const orderId = generateUniqueOrderId(orders);
    const enrichedItems: OrderLineItem[] = payload.orderItems.map((item) => {
      const listing = updatedListings.find((p) => p._id === item.productId);
      return {
        ...item,
        sellerId: item.sellerId || listing?.sellerId || "seller-rabbit",
        sellerName:
          item.sellerName || listing?.seller?.storeName || "Rabbit Flagship",
        sellerSlug: item.sellerSlug || listing?.seller?.slug,
        categoryId: item.categoryId || listing?.categoryId,
        ...(item.itemType ? { itemType: item.itemType } : {}),
        ...(item.serviceBooking ? { serviceBooking: item.serviceBooking } : {}),
      };
    });

    const computedSplits = splitCheckoutBySeller({
      items: enrichedItems.map((item) => ({
        sku: item.sku,
        productId: item.productId,
        slug: item.productId,
        name: item.name,
        brand: "",
        sellerId: item.sellerId,
        sellerName: item.sellerName,
        sellerSlug: item.sellerSlug,
        categoryId: item.categoryId,
        color: item.color,
        size: item.size,
        price: item.price,
        originalPrice: null,
        maxStock: 99,
        image: item.image,
        quantity: item.quantity,
        isUnavailable: false,
        unavailableReason: "",
        ...(item.itemType ? { itemType: item.itemType } : {}),
        ...(item.serviceBooking ? { serviceBooking: item.serviceBooking } : {}),
      })),
      appliedCoupon:
        Number(payload.discount) > 0
          ? {
              _id: "applied",
              code: "PROMO",
              type: "fixed",
              value: Number(payload.discount),
            }
          : null,
      shippingMethodId:
        payload.shippingMethodId ||
        (String(payload.shippingMethod || "")
          .toLowerCase()
          .includes("express")
          ? "express"
          : "standard"),
      country: resolvedShippingAddress?.country || "",
      commissionOverrides: loadCommissionRulesMap(),
    });

    const subOrders = buildPersistedSubOrders(
      orderId,
      computedSplits,
      payload.status || "Processing",
    );
    const totalPlatformCommission = Number(
      subOrders
        .reduce((sum, s) => sum + s.platformCommission, 0)
        .toFixed(2),
    );

    const nowIso = new Date().toISOString();
    const escrowAmount = Number(payload.totalPrice || 0);
    const diasporaDest = diasporaCheck.normalized
      ? diasporaCheck.normalized.recipientSubCity
        ? `${diasporaCheck.normalized.recipientSubCity}, ${diasporaCheck.normalized.recipientCity}`
        : diasporaCheck.normalized.recipientCity
      : "";
    const escrowNote = diasporaCheck.normalized
      ? `Diaspora USD payment ($${escrowAmount.toFixed(2)}) locked in escrow for delivery to ${diasporaCheck.normalized.recipientName} (${diasporaDest}).`
      : acceptedOfferRef
        ? `Agreed-offer payment ($${escrowAmount.toFixed(2)}) locked in escrow pending handoff confirmation.`
        : `Order payment ($${escrowAmount.toFixed(2)}) held in escrow until delivery confirmation.`;
    const escrow = buildInitialEscrowRecord(
      escrowAmount,
      "Rabbit Escrow",
      escrowNote,
      nowIso,
      orderId,
    );

    const createdBookings: BookingRecord[] = stagedBookings.map(
      ({ item, serviceListing }, idx) => ({
        _id: `BKG-${Date.now().toString().slice(-6)}-${idx + 1}`,
        listingId: serviceListing._id,
        listingName: serviceListing.name,
        sellerId: serviceListing.sellerId,
        slot:
          item.serviceBooking?.slot ||
          (isBookingListing(serviceListing)
            ? serviceListing.availabilitySlots?.[0]
            : undefined) ||
          "Tomorrow · 09:00 AM",
        serviceArea:
          item.serviceBooking?.serviceArea ||
          serviceListing.location?.subCity ||
          serviceListing.location?.city ||
          "Addis Ababa",
        customerName:
          `${resolvedShippingAddress.firstName || ""} ${resolvedShippingAddress.lastName || ""}`.trim() ||
          "Marketplace Buyer",
        customerEmail: String(payload.customerEmail || "").trim().toLowerCase(),
        customerPhone:
          resolvedShippingAddress.phone || "+251 91 100 0000",
        notes: item.serviceBooking?.linkedListingName
          ? `Paired bundle for ${item.serviceBooking.linkedListingName} (Order #${orderId})`
          : `Bundled with Order #${orderId}`,
        quotedPrice: Number(item.price || 0),
        currency: "USD",
        status: "confirmed",
        linkedOrderId: orderId,
        linkedListingId: item.serviceBooking?.linkedListingId,
        createdAt: nowIso,
      }),
    );

    const newOrder: OrderRecord = {
      ...(payload as OrderRecord),
      _id: orderId,
      shippingAddress: resolvedShippingAddress,
      settlementCurrency: diasporaCheck.normalized
        ? "USD"
        : payload.settlementCurrency || "USD",
      diasporaOrder: diasporaCheck.normalized || undefined,
      orderItems: enrichedItems,
      subOrders,
      ...(createdBookings.length > 0 ? { linkedBookings: createdBookings } : {}),
      totalPlatformCommission,
      escrow,
      createdAt: nowIso,
      status: payload.status || "Processing",
      isDelivered: false,
      refundedAmount: 0,
      returnRequest: null,
      trackingNumber: `TRK-${Math.floor(10000000 + Math.random() * 90000000)}`,
    };

    writeMockStore(API_STORAGE_KEYS.LISTINGS, updatedListings);
    writeMockStore(
      API_STORAGE_KEYS.INVENTORY_LOGS,
      [...newLogs, ...logs].slice(0, 200),
    );
    if (createdBookings.length > 0) {
      const existingBookings = readMockStore<BookingRecord[]>(
        API_STORAGE_KEYS.BOOKINGS,
        [],
      );
      writeMockStore(API_STORAGE_KEYS.BOOKINGS, [
        ...createdBookings,
        ...existingBookings,
      ]);
    }
    saveOrders([newOrder, ...orders]);

    if (acceptedOfferRef && verifiedOfferThreads) {
      const tIdx = verifiedOfferThreads.findIndex(
        (t) => t._id === acceptedOfferRef.threadId,
      );
      if (tIdx !== -1) {
        const t = verifiedOfferThreads[tIdx];
        const nextMessages = t.messages.map((msg) =>
          msg.offer?.offerId === acceptedOfferRef.offerId
            ? {
                ...msg,
                offer: {
                  ...msg.offer,
                  status: "paid" as const,
                  orderId,
                },
              }
            : msg,
        );
        nextMessages.push({
          _id: `msg-paid-${Date.now()}`,
          threadId: t._id,
          senderRole: "system",
          senderName: "Rabbit Escrow Desk",
          kind: "system_notice",
          text: `Escrow funded via Managed Checkout (Order #${orderId}). Funds are held safely until handoff.`,
          readByBuyer: true,
          readBySeller: false,
          createdAt: nowIso,
        });
        const nextThreads = [...verifiedOfferThreads];
        nextThreads[tIdx] = {
          ...t,
          status: "paid",
          linkedOrderId: orderId,
          unreadBySeller: t.unreadBySeller + 1,
          lastMessagePreview: `Paid via Escrow · #${orderId}`,
          lastMessageAt: nowIso,
          messages: nextMessages,
        };
        saveChatThreads(nextThreads);
        publishChatEvent({
          type: "thread_updated",
          threadId: t._id,
          senderTabId: CURRENT_TAB_ID,
          timestamp: nowIso,
        });
      }
    }

    if (acceptedQuoteRef && verifiedQuotes && verifiedRequests) {
      const nextQuotes = verifiedQuotes.map((q) =>
        q._id === acceptedQuoteRef.quoteId
          ? {
              ...q,
              status: "paid" as const,
              orderId,
              paidAt: nowIso,
            }
          : q,
      );
      writeMockStore(API_STORAGE_KEYS.SELLER_QUOTES, nextQuotes);
      const nextRequests = verifiedRequests.map((r) =>
        r._id === acceptedQuoteRef.requestId
          ? {
              ...r,
              status: "awarded" as const,
              awardedQuoteId: acceptedQuoteRef.quoteId,
            }
          : r,
      );
      writeMockStore(API_STORAGE_KEYS.BUYER_REQUESTS, nextRequests);
    }

    return HttpResponse.json(newOrder, { status: 201 });
  }),

  http.patch("/api/orders/:id/status", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { status: string };
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const updated: OrderRecord = {
      ...orders[idx],
      status: body.status,
      isDelivered: body.status === "Delivered",
      deliveredAt:
        body.status === "Delivered"
          ? orders[idx].deliveredAt || new Date().toISOString()
          : orders[idx].deliveredAt,
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return HttpResponse.json(updated);
  }),

  http.post("/api/orders/:id/cancel", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const order = orders[idx];
    if (order.status !== "Processing") {
      return HttpResponse.json(
        {
          message: `Orders in "${order.status}" status cannot be cancelled`,
          code: "CANNOT_CANCEL_ORDER",
        },
        { status: 409 },
      );
    }

    const rawListings = readMockStore<unknown[]>(
      API_STORAGE_KEYS.LISTINGS,
      SEED_LISTINGS,
    );
    const updatedListings: Listing[] = rawListings.map(normalizeListingRecord);
    const logs = readMockStore<Array<Record<string, unknown>>>(
      API_STORAGE_KEYS.INVENTORY_LOGS,
      [],
    );
    const restoreLogs: Array<Record<string, unknown>> = [];

    for (const item of order.orderItems || []) {
      const pIdx = updatedListings.findIndex((p) => p._id === item.productId);
      if (pIdx === -1) continue;
      const listing = updatedListings[pIdx];
      if (!isBuyNowListing(listing)) continue;
      const variants = [...getVariants(listing)];
      const vIdx = variants.findIndex((v) => v.sku === item.sku);
      if (vIdx === -1) continue;

      const prevStock = variants[vIdx].stock;
      const nextStock = prevStock + Number(item.quantity || 0);
      variants[vIdx] = { ...variants[vIdx], stock: nextStock };
      updatedListings[pIdx] = { ...listing, variants };

      restoreLogs.push({
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        productId: listing._id,
        productName: listing.name,
        sku: item.sku,
        delta: Number(item.quantity || 0),
        previousStock: prevStock,
        newStock: nextStock,
        reason: "order_cancelled",
      });
    }

    const updatedOrder: OrderRecord = {
      ...order,
      status: "Cancelled",
      cancellationReason: body.reason || "Customer requested cancellation",
      cancelledAt: new Date().toISOString(),
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updatedOrder;

    writeMockStore(API_STORAGE_KEYS.LISTINGS, updatedListings);
    if (restoreLogs.length > 0) {
      writeMockStore(
        API_STORAGE_KEYS.INVENTORY_LOGS,
        [...restoreLogs, ...logs].slice(0, 200),
      );
    }
    saveOrders(nextOrders);
    return HttpResponse.json(updatedOrder);
  }),

  http.post("/api/orders/:id/return", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const order = orders[idx];
    if (order.status !== "Delivered") {
      return HttpResponse.json(
        {
          message: "Returns can only be requested for delivered orders",
          code: "RETURN_NOT_ELIGIBLE",
        },
        { status: 409 },
      );
    }
    if (order.returnRequest) {
      return HttpResponse.json(
        {
          message: "A return request already exists for this order",
          code: "RETURN_ALREADY_REQUESTED",
        },
        { status: 409 },
      );
    }

    const updated: OrderRecord = {
      ...order,
      returnRequest: {
        status: "Approved — Label Ready",
        reason: String(body.reason || "").trim() || "Size / fit issue",
        requestedAt: new Date().toISOString(),
        rmaCode: `RMA-${order._id.replace("ORD-", "")}`,
        carrier: "Rabbit Express Returns",
      },
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return HttpResponse.json(updated);
  }),

  http.post("/api/orders/:id/refund", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { amount: number };
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const order = orders[idx];
    const nextRefund = Math.min(
      order.totalPrice,
      (Number(order.refundedAmount) || 0) + Number(body.amount),
    );

    const updated: OrderRecord = {
      ...order,
      refundedAmount: Number(nextRefund.toFixed(2)),
      status: nextRefund >= order.totalPrice ? "Refunded" : order.status,
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return HttpResponse.json(updated);
  }),

  http.patch(
    "/api/orders/:id/sub-orders/:subOrderId/status",
    async ({ params, request }) => {
      await applyMockDelay(request);
      const body = (await request.json()) as { status: string };
      const orders = loadOrders();
      const idx = orders.findIndex((item) => item._id === params.id);
      if (idx === -1) {
        return HttpResponse.json(
          { message: "Order not found", code: "ORDER_NOT_FOUND" },
          { status: 404 },
        );
      }

      const order = orders[idx];
      const existingSubs = order.subOrders || [];
      const subIdx = existingSubs.findIndex((s) => s._id === params.subOrderId);
      if (subIdx === -1) {
        return HttpResponse.json(
          { message: "Sub-order not found", code: "ORDER_NOT_FOUND" },
          { status: 404 },
        );
      }

      const nextSubs = [...existingSubs];
      nextSubs[subIdx] = { ...nextSubs[subIdx], status: body.status };

      const allDelivered = nextSubs.every((s) => s.status === "Delivered");
      const anyShipped = nextSubs.some(
        (s) => s.status === "Shipped" || s.status === "Delivered",
      );
      const aggregateStatus = allDelivered
        ? "Delivered"
        : anyShipped
          ? "Shipped"
          : order.status;

      const updated: OrderRecord = {
        ...order,
        subOrders: nextSubs,
        status: aggregateStatus,
        isDelivered: allDelivered,
        deliveredAt: allDelivered
          ? order.deliveredAt || new Date().toISOString()
          : order.deliveredAt,
      };

      const nextOrders = [...orders];
      nextOrders[idx] = updated;
      saveOrders(nextOrders);
      return HttpResponse.json(updated);
    },
  ),

  http.post("/api/orders/:id/escrow", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      action?: "release" | "dispute" | "refund" | "verify_handoff";
      reason?: string;
      actorName?: string;
      pin?: string;
    };

    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Order not found", code: "ORDER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const order = orders[idx];
    const currentEscrow =
      order.escrow ||
      buildInitialEscrowRecord(
        order.totalPrice,
        "Rabbit Escrow",
        "Initial escrow hold initialized.",
        order.createdAt,
        order._id,
      );

    const action = body.action || "release";
    const actor = body.actorName?.trim() || "Buyer";
    const nowIso = new Date().toISOString();

    if (action === "release" || action === "verify_handoff") {
      if (
        currentEscrow.status !== "held" &&
        currentEscrow.status !== "disputed"
      ) {
        return HttpResponse.json(
          {
            message: `Escrow cannot be released from "${currentEscrow.status}" state.`,
            code: "INVALID_ESCROW_STATE",
          },
          { status: 409 },
        );
      }

      if (action === "verify_handoff") {
        const expectedPin = String(currentEscrow.handoffPin || "").trim();
        const submittedPin = parseEscrowHandoffInput(body.pin, order._id);
        if (!expectedPin || !submittedPin || submittedPin !== expectedPin) {
          return HttpResponse.json(
            {
              message: "Invalid 6-digit buyer handoff PIN or QR token.",
              code: "INVALID_HANDOFF_PIN",
            },
            { status: 400 },
          );
        }
      }

      const nextEscrow: EscrowRecord = {
        ...currentEscrow,
        status: "released",
        releasedAt: nowIso,
        ...(action === "verify_handoff"
          ? {
              handoffVerifiedAt: nowIso,
              handoffVerifiedBy: actor,
            }
          : {}),
        timeline: [
          ...currentEscrow.timeline,
          {
            id: `esc-${Date.now()}-rel`,
            timestamp: nowIso,
            status: "released",
            actor,
            note:
              action === "verify_handoff"
                ? `6-digit buyer handoff PIN verified by ${actor} — escrow funds released to merchant.`
                : body.reason?.trim() ||
                  "Buyer confirmed receipt/handoff — funds released to merchant.",
          },
        ],
      };

      const nextSubs = order.subOrders?.map((sub) => ({
        ...sub,
        status: "Delivered",
      }));

      const updated: OrderRecord = {
        ...order,
        status: "Delivered",
        isDelivered: true,
        deliveredAt: order.deliveredAt || nowIso,
        subOrders: nextSubs,
        escrow: nextEscrow,
      };
      const next = [...orders];
      next[idx] = updated;
      saveOrders(next);
      return HttpResponse.json(updated);
    }

    if (action === "dispute") {
      if (currentEscrow.status !== "held") {
        return HttpResponse.json(
          {
            message: "Only held escrow funds can be disputed.",
            code: "INVALID_ESCROW_STATE",
          },
          { status: 409 },
        );
      }
      const reason = String(body.reason || "").trim();
      if (!reason) {
        return HttpResponse.json(
          {
            message: "Provide a clear reason to open an escrow dispute.",
            code: "VALIDATION_ERROR",
          },
          { status: 400 },
        );
      }

      const nextEscrow: EscrowRecord = {
        ...currentEscrow,
        status: "disputed",
        disputeReason: reason,
        timeline: [
          ...currentEscrow.timeline,
          {
            id: `esc-${Date.now()}-disp`,
            timestamp: nowIso,
            status: "disputed",
            actor,
            note: `Dispute opened: ${reason}`,
          },
        ],
      };

      const updated: OrderRecord = {
        ...order,
        escrow: nextEscrow,
      };
      const next = [...orders];
      next[idx] = updated;
      saveOrders(next);
      return HttpResponse.json(updated);
    }

    // refund
    if (
      currentEscrow.status !== "held" &&
      currentEscrow.status !== "disputed"
    ) {
      return HttpResponse.json(
        {
          message: `Cannot issue escrow refund from "${currentEscrow.status}" state.`,
          code: "INVALID_ESCROW_STATE",
        },
        { status: 409 },
      );
    }

    const nextEscrow: EscrowRecord = {
      ...currentEscrow,
      status: "refunded",
      refundedAt: nowIso,
      timeline: [
        ...currentEscrow.timeline,
        {
          id: `esc-${Date.now()}-ref`,
          timestamp: nowIso,
          status: "refunded",
          actor,
          note:
            body.reason?.trim() ||
            "Full refund issued back to buyer from Rabbit Escrow.",
        },
      ],
    };

    const nextSubs = order.subOrders?.map((sub) => ({
      ...sub,
      status: "Refunded",
    }));

    const updated: OrderRecord = {
      ...order,
      status: "Refunded",
      refundedAmount: Number(order.totalPrice || 0),
      subOrders: nextSubs,
      escrow: nextEscrow,
    };
    const next = [...orders];
    next[idx] = updated;
    saveOrders(next);
    return HttpResponse.json(updated);
  }),
];
