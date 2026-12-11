import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import {
  detectOffPlatformScamRisk,
  SEED_CHAT_THREADS,
} from "../../data/chatSeeds.ts";
import type { CurrencyCode, Listing } from "../../types/listing.ts";
import type {
  ChatAttachment,
  ChatMessage,
  ChatMessageKind,
  ChatParticipantRole,
  ChatThread,
  SharedListingCardRef,
} from "../../types/chat.ts";
import {
  CURRENT_TAB_ID,
  publishChatEvent,
} from "../../utils/chatTransport.ts";
import { convertCurrencyAmount } from "../../utils/currencyHelpers.ts";
import {
  getListingDisplayImages,
  getListingPriceRange,
} from "../../utils/listingHelpers.ts";
import {
  applyMockDelay,
  readMockStore,
  writeMockStore,
} from "../storage.ts";
import { loadInitialListingsWithDrafts } from "./monetizationStore.ts";

export function loadChatThreads(): ChatThread[] {
  const threads = readMockStore<ChatThread[]>(
    API_STORAGE_KEYS.CHAT_THREADS,
    SEED_CHAT_THREADS,
  );
  return [...threads].sort(
    (a, b) =>
      new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );
}

export function saveChatThreads(threads: ChatThread[]): ChatThread[] {
  return writeMockStore(API_STORAGE_KEYS.CHAT_THREADS, threads);
}

function buildListingCardRef(listing: Listing): SharedListingCardRef {
  const img = getListingDisplayImages(listing)[0];
  const { price } = getListingPriceRange(listing);
  return {
    listingId: listing._id,
    slug: listing.slug,
    name: listing.name,
    price,
    currency: listing.currency || "USD",
    image: img?.url || "",
    category: listing.category,
  };
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function upsertListingOfferIntoThread({
  listing,
  buyerName,
  buyerEmail,
  amountUsd,
  displayCurrency,
  displayAmount,
  text,
  type,
}: {
  listing: Listing;
  buyerName: string;
  buyerEmail: string;
  amountUsd: number | null;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  text: string;
  type: "offer" | "inquiry";
}): ChatThread {
  const threads = loadChatThreads();
  const normalizedEmail = buyerEmail.trim().toLowerCase();
  const existingIdx = threads.findIndex(
    (t) =>
      t.listingId === listing._id &&
      t.buyerEmail.toLowerCase() === normalizedEmail,
  );

  const nowIso = new Date().toISOString();
  const card = buildListingCardRef(listing);

  if (existingIdx === -1) {
    const threadId = createId("thr");
    const offerId = createId("ofr");
    const message: ChatMessage =
      type === "offer" && amountUsd
        ? {
            _id: createId("msg"),
            threadId,
            senderRole: "buyer",
            senderName: buyerName,
            senderEmail: normalizedEmail,
            kind: "offer",
            text,
            offer: {
              offerId,
              amountUsd,
              displayCurrency,
              displayAmount,
              status: "pending",
              proposedBy: "buyer",
            },
            readByBuyer: true,
            readBySeller: false,
            createdAt: nowIso,
          }
        : {
            _id: createId("msg"),
            threadId,
            senderRole: "buyer",
            senderName: buyerName,
            senderEmail: normalizedEmail,
            kind: "listing_card",
            text: text || `Started conversation about ${listing.name}`,
            sharedListing: card,
            readByBuyer: true,
            readBySeller: false,
            createdAt: nowIso,
          };

    const newThread: ChatThread = {
      _id: threadId,
      listingId: listing._id,
      listingName: listing.name,
      listingSlug: listing.slug,
      listingImage: card.image,
      listingPrice: card.price,
      listingCurrency: card.currency,
      listingFulfillmentType: listing.fulfillmentType,
      listingCategoryId: listing.categoryId,
      sellerId: listing.sellerId,
      sellerName: listing.seller?.storeName || listing.brand || "Rabbit Store",
      sellerSlug: listing.seller?.slug,
      buyerId: normalizedEmail,
      buyerName,
      buyerEmail: normalizedEmail,
      status: "open",
      unreadByBuyer: 0,
      unreadBySeller: 1,
      lastMessagePreview:
        type === "offer" && amountUsd
          ? `Offer $${amountUsd.toLocaleString()} · Pending`
          : message.text || listing.name,
      lastMessageAt: nowIso,
      createdAt: nowIso,
      messages: [message],
    };

    saveChatThreads([newThread, ...threads]);
    publishChatEvent({
      type: "thread_updated",
      threadId,
      senderTabId: CURRENT_TAB_ID,
      timestamp: nowIso,
    });
    return newThread;
  }

  const target = threads[existingIdx];
  const offerId = createId("ofr");
  const nextMessage: ChatMessage =
    type === "offer" && amountUsd
      ? {
          _id: createId("msg"),
          threadId: target._id,
          senderRole: "buyer",
          senderName: buyerName,
          senderEmail: normalizedEmail,
          kind: "offer",
          text,
          offer: {
            offerId,
            amountUsd,
            displayCurrency,
            displayAmount,
            status: "pending",
            proposedBy: "buyer",
          },
          readByBuyer: true,
          readBySeller: false,
          createdAt: nowIso,
        }
      : {
          _id: createId("msg"),
          threadId: target._id,
          senderRole: "buyer",
          senderName: buyerName,
          senderEmail: normalizedEmail,
          kind: "text",
          text,
          readByBuyer: true,
          readBySeller: false,
          createdAt: nowIso,
        };

  const updated: ChatThread = {
    ...target,
    unreadBySeller: target.unreadBySeller + 1,
    lastMessagePreview:
      type === "offer" && amountUsd
        ? `Offer $${amountUsd.toLocaleString()} · Pending`
        : nextMessage.text || target.lastMessagePreview,
    lastMessageAt: nowIso,
    messages: [...target.messages, nextMessage],
  };

  const nextList = [...threads];
  nextList[existingIdx] = updated;
  saveChatThreads(nextList);
  publishChatEvent({
    type: "thread_updated",
    threadId: updated._id,
    senderTabId: CURRENT_TAB_ID,
    timestamp: nowIso,
  });
  return updated;
}

export const chatHandlers = [
  http.get("/api/chat/threads", async ({ request }) => {
    await applyMockDelay(request);
    const url = new URL(request.url);
    const listingId = url.searchParams.get("listingId");
    const buyerEmail = url.searchParams.get("buyerEmail")?.toLowerCase();
    const sellerId = url.searchParams.get("sellerId");

    let threads = loadChatThreads();
    if (listingId) {
      threads = threads.filter((t) => t.listingId === listingId);
    }
    if (buyerEmail) {
      threads = threads.filter(
        (t) => t.buyerEmail.toLowerCase() === buyerEmail,
      );
    }
    if (sellerId) {
      threads = threads.filter((t) => t.sellerId === sellerId);
    }
    return HttpResponse.json(threads);
  }),

  http.get("/api/chat/threads/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const thread = loadChatThreads().find((t) => t._id === params.id);
    if (!thread) {
      return HttpResponse.json(
        { message: "Conversation thread not found", code: "THREAD_NOT_FOUND" },
        { status: 404 },
      );
    }
    return HttpResponse.json(thread);
  }),

  http.post("/api/chat/threads", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      listingId?: string;
      buyerName?: string;
      buyerEmail?: string;
      initialMessage?: string;
    };

    const listing = loadInitialListingsWithDrafts().find(
      (l) => l._id === body.listingId || l.slug === body.listingId,
    );
    if (!listing) {
      return HttpResponse.json(
        { message: "Listing not found", code: "PRODUCT_NOT_FOUND" },
        { status: 404 },
      );
    }

    const buyerEmail = String(body.buyerEmail || "guest@example.com")
      .trim()
      .toLowerCase();
    const buyerName = String(body.buyerName || "Marketplace Buyer").trim();

    const threads = loadChatThreads();
    const existing = threads.find(
      (t) =>
        t.listingId === listing._id &&
        t.buyerEmail.toLowerCase() === buyerEmail,
    );
    if (existing) {
      return HttpResponse.json(existing);
    }

    const created = upsertListingOfferIntoThread({
      listing,
      buyerName,
      buyerEmail,
      amountUsd: null,
      displayCurrency: listing.currency || "USD",
      displayAmount: getListingPriceRange(listing).price,
      text:
        body.initialMessage?.trim() ||
        `Hi ${listing.seller?.storeName || "Seller"}, I have a question about "${listing.name}".`,
      type: "inquiry",
    });

    return HttpResponse.json(created, { status: 201 });
  }),

  http.post("/api/chat/threads/:id/messages", async ({ params, request }) => {
    await applyMockDelay(request);
    const threads = loadChatThreads();
    const idx = threads.findIndex((t) => t._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Thread not found", code: "THREAD_NOT_FOUND" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      senderRole?: ChatParticipantRole;
      senderName?: string;
      senderEmail?: string;
      kind?: ChatMessageKind;
      text?: string;
      attachments?: ChatAttachment[];
      sharedListingId?: string;
      offerAmountUsd?: number;
      displayCurrency?: CurrencyCode;
    };

    const senderRole: ChatParticipantRole =
      body.senderRole === "seller" ? "seller" : "buyer";
    const kind: ChatMessageKind = body.kind || "text";
    const thread = threads[idx];
    const nowIso = new Date().toISOString();
    const text = String(body.text || "").trim();

    if (
      kind === "text" &&
      !text &&
      (!body.attachments || body.attachments.length === 0)
    ) {
      return HttpResponse.json(
        { message: "Message cannot be empty.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    if (kind === "offer" && (!body.offerAmountUsd || body.offerAmountUsd <= 0)) {
      return HttpResponse.json(
        { message: "Offer amount must be positive.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    let sharedListing: SharedListingCardRef | undefined;
    if (kind === "listing_card") {
      const refId = body.sharedListingId || thread.listingId;
      const found = loadInitialListingsWithDrafts().find((l) => l._id === refId);
      if (found) {
        sharedListing = buildListingCardRef(found);
      }
    }

    const displayCurrency: CurrencyCode =
      body.displayCurrency === "ETB" ? "ETB" : "USD";
    const scamCheck = detectOffPlatformScamRisk(text);

    const message: ChatMessage = {
      _id: createId("msg"),
      threadId: thread._id,
      senderRole,
      senderName:
        body.senderName?.trim() ||
        (senderRole === "seller" ? thread.sellerName : thread.buyerName),
      senderEmail: body.senderEmail,
      kind,
      text: text || undefined,
      attachments:
        Array.isArray(body.attachments) && body.attachments.length > 0
          ? body.attachments
          : undefined,
      sharedListing,
      offer:
        kind === "offer" && body.offerAmountUsd
          ? {
              offerId: createId("ofr"),
              amountUsd: Number(Number(body.offerAmountUsd).toFixed(2)),
              displayCurrency,
              displayAmount: convertCurrencyAmount(
                Number(body.offerAmountUsd),
                displayCurrency,
                "USD",
              ),
              status: "pending",
              proposedBy: senderRole === "seller" ? "seller" : "buyer",
            }
          : undefined,
      readByBuyer: senderRole === "buyer",
      readBySeller: senderRole === "seller",
      scamFlagged: scamCheck.isRisky,
      createdAt: nowIso,
    };

    const preview =
      kind === "offer" && message.offer
        ? `Offer $${message.offer.amountUsd.toLocaleString()} · Pending`
        : kind === "listing_card" && sharedListing
          ? `Shared listing: ${sharedListing.name}`
          : message.attachments?.length
            ? `Photo attachment${text ? `: ${text}` : ""}`
            : text;

    const updated: ChatThread = {
      ...thread,
      unreadByBuyer:
        senderRole === "seller" ? thread.unreadByBuyer + 1 : thread.unreadByBuyer,
      unreadBySeller:
        senderRole === "buyer" ? thread.unreadBySeller + 1 : thread.unreadBySeller,
      lastMessagePreview: preview,
      lastMessageAt: nowIso,
      messages: [...thread.messages, message],
    };

    const nextThreads = [...threads];
    nextThreads[idx] = updated;
    saveChatThreads(nextThreads);
    publishChatEvent({
      type: "thread_updated",
      threadId: updated._id,
      senderTabId: CURRENT_TAB_ID,
      timestamp: nowIso,
    });

    return HttpResponse.json({ thread: updated, message }, { status: 201 });
  }),

  http.patch(
    "/api/chat/threads/:id/offers/:offerId",
    async ({ params, request }) => {
      await applyMockDelay(request);
      const threads = loadChatThreads();
      const idx = threads.findIndex((t) => t._id === params.id);
      if (idx === -1) {
        return HttpResponse.json(
          { message: "Thread not found", code: "THREAD_NOT_FOUND" },
          { status: 404 },
        );
      }

      const body = (await request.json()) as {
        action?: "accept" | "counter" | "decline";
        actorRole?: "buyer" | "seller";
        actorName?: string;
        counterAmountUsd?: number;
        displayCurrency?: CurrencyCode;
      };

      const thread = threads[idx];
      const msgIdx = thread.messages.findIndex(
        (m) => m.offer?.offerId === params.offerId,
      );
      if (msgIdx === -1 || !thread.messages[msgIdx].offer) {
        return HttpResponse.json(
          { message: "Offer not found", code: "OFFER_NOT_FOUND" },
          { status: 404 },
        );
      }

      const targetMessage = thread.messages[msgIdx];
      const currentOffer = targetMessage.offer!;
      if (currentOffer.status !== "pending") {
        return HttpResponse.json(
          {
            message: `Offer is already ${currentOffer.status}.`,
            code: "INVALID_OFFER_STATE",
          },
          { status: 409 },
        );
      }

      const action = body.action || "accept";
      const actorRole = body.actorRole === "buyer" ? "buyer" : "seller";
      const actorName =
        body.actorName?.trim() ||
        (actorRole === "seller" ? thread.sellerName : thread.buyerName);
      const nowIso = new Date().toISOString();

      if (action === "counter") {
        const counterUsd = Number(body.counterAmountUsd);
        if (!Number.isFinite(counterUsd) || counterUsd <= 0) {
          return HttpResponse.json(
            {
              message: "Counter offer amount must be greater than $0.",
              code: "VALIDATION_ERROR",
            },
            { status: 400 },
          );
        }

        const updatedOrigin: ChatMessage = {
          ...targetMessage,
          offer: {
            ...currentOffer,
            status: "countered",
            counteredAmountUsd: Number(counterUsd.toFixed(2)),
          },
        };

        const displayCurr: CurrencyCode =
          body.displayCurrency === "ETB" ? "ETB" : "USD";
        const counterMsg: ChatMessage = {
          _id: createId("msg"),
          threadId: thread._id,
          senderRole: actorRole,
          senderName: actorName,
          kind: "offer",
          text: `${actorName} countered with $${counterUsd.toLocaleString()}`,
          offer: {
            offerId: createId("ofr"),
            amountUsd: Number(counterUsd.toFixed(2)),
            displayCurrency: displayCurr,
            displayAmount: convertCurrencyAmount(counterUsd, displayCurr, "USD"),
            status: "pending",
            proposedBy: actorRole,
            parentOfferId: currentOffer.offerId,
          },
          readByBuyer: actorRole === "buyer",
          readBySeller: actorRole === "seller",
          createdAt: nowIso,
        };

        const nextMessages = [...thread.messages];
        nextMessages[msgIdx] = updatedOrigin;
        nextMessages.push(counterMsg);

        const updatedThread: ChatThread = {
          ...thread,
          unreadByBuyer:
            actorRole === "seller"
              ? thread.unreadByBuyer + 1
              : thread.unreadByBuyer,
          unreadBySeller:
            actorRole === "buyer"
              ? thread.unreadBySeller + 1
              : thread.unreadBySeller,
          lastMessagePreview: `Counter offer $${counterUsd.toLocaleString()} · Pending`,
          lastMessageAt: nowIso,
          messages: nextMessages,
        };

        const nextList = [...threads];
        nextList[idx] = updatedThread;
        saveChatThreads(nextList);
        publishChatEvent({
          type: "thread_updated",
          threadId: updatedThread._id,
          senderTabId: CURRENT_TAB_ID,
          timestamp: nowIso,
        });
        return HttpResponse.json(updatedThread);
      }

      const nextOfferStatus = action === "accept" ? "accepted" : "declined";
      const updatedMessage: ChatMessage = {
        ...targetMessage,
        offer: {
          ...currentOffer,
          status: nextOfferStatus,
          acceptedAt: action === "accept" ? nowIso : undefined,
        },
      };

      const systemNote: ChatMessage = {
        _id: createId("msg"),
        threadId: thread._id,
        senderRole: "system",
        senderName: "Rabbit Escrow Desk",
        kind: "system_notice",
        text:
          action === "accept"
            ? `${actorName} accepted $${currentOffer.amountUsd.toLocaleString()}. Use Pay Agreed Price below to lock escrow checkout.`
            : `${actorName} declined the offer of $${currentOffer.amountUsd.toLocaleString()}.`,
        readByBuyer: false,
        readBySeller: false,
        createdAt: nowIso,
      };

      const nextMessages = [...thread.messages];
      nextMessages[msgIdx] = updatedMessage;
      nextMessages.push(systemNote);

      const updatedThread: ChatThread = {
        ...thread,
        status: action === "accept" ? "deal_agreed" : thread.status,
        agreedPriceUsd:
          action === "accept" ? currentOffer.amountUsd : thread.agreedPriceUsd,
        agreedOfferId:
          action === "accept" ? currentOffer.offerId : thread.agreedOfferId,
        unreadByBuyer: thread.unreadByBuyer + 1,
        unreadBySeller:
          actorRole === "buyer" ? thread.unreadBySeller + 1 : thread.unreadBySeller,
        lastMessagePreview:
          action === "accept"
            ? `Accepted $${currentOffer.amountUsd.toLocaleString()} · Ready for Escrow Checkout`
            : `Declined offer ($${currentOffer.amountUsd.toLocaleString()})`,
        lastMessageAt: nowIso,
        messages: nextMessages,
      };

      const nextList = [...threads];
      nextList[idx] = updatedThread;
      saveChatThreads(nextList);
      publishChatEvent({
        type: "thread_updated",
        threadId: updatedThread._id,
        senderTabId: CURRENT_TAB_ID,
        timestamp: nowIso,
      });
      return HttpResponse.json(updatedThread);
    },
  ),

  http.patch("/api/chat/threads/:id/read", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json().catch(() => ({}))) as {
      readerRole?: "buyer" | "seller";
    };
    const readerRole = body.readerRole === "seller" ? "seller" : "buyer";

    const threads = loadChatThreads();
    const idx = threads.findIndex((t) => t._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "Thread not found", code: "THREAD_NOT_FOUND" },
        { status: 404 },
      );
    }

    const thread = threads[idx];
    const nextMessages = thread.messages.map((msg) => ({
      ...msg,
      readByBuyer: readerRole === "buyer" ? true : msg.readByBuyer,
      readBySeller: readerRole === "seller" ? true : msg.readBySeller,
    }));

    const updated: ChatThread = {
      ...thread,
      unreadByBuyer: readerRole === "buyer" ? 0 : thread.unreadByBuyer,
      unreadBySeller: readerRole === "seller" ? 0 : thread.unreadBySeller,
      messages: nextMessages,
    };

    const nextList = [...threads];
    nextList[idx] = updated;
    saveChatThreads(nextList);
    publishChatEvent({
      type: "read_receipt",
      threadId: updated._id,
      readerRole,
      senderTabId: CURRENT_TAB_ID,
    });
    return HttpResponse.json(updated);
  }),
];
