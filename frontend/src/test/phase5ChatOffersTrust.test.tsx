import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import {
  getChatThreadById,
  markChatThreadRead,
  respondToThreadOffer,
  sendChatMessage,
} from "../api/chatApi.ts";
import { getListingById } from "../api/listingsApi.ts";
import { getModerationQueue } from "../api/moderationApi.ts";
import {
  createOrder,
  getOrderById,
  transitionOrderEscrow,
} from "../api/ordersApi.ts";
import Checkout from "../components/Cart/Checkout.jsx";
import EscrowTimelinePanel from "../components/Marketplace/EscrowTimelinePanel.tsx";
import ListingTrustPanel from "../components/Marketplace/ListingTrustPanel.tsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { detectOffPlatformScamRisk } from "../data/chatSeeds.ts";
import { SEED_LISTINGS } from "../data/listings.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import MessagesInboxPage from "../pages/MessagesInboxPage.tsx";
import ModerationQueuePage from "../pages/admin/ModerationQueuePage.tsx";
import {
  subscribeChatEvents,
  type ChatRealtimeEvent,
} from "../utils/chatTransport.ts";

function Phase5TestShell({
  children,
  initialEntries = ["/"],
}: {
  children: React.ReactNode;
  initialEntries?: string[];
}) {
  const client = createAppQueryClient();
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ProductProvider>
          <MarketplaceProvider>
            <OrderProvider>
              <WishlistProvider>
                <CartProvider>
                  <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
                </CartProvider>
              </WishlistProvider>
            </OrderProvider>
          </MarketplaceProvider>
        </ProductProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("Phase 5: Chat, Structured Offers, Trust & Escrow", () => {
  it("completes structured offer counter/accept over BroadcastChannel and settles classifieds deal via Escrow Checkout", async () => {
    const receivedEvents: ChatRealtimeEvent[] = [];
    const unsubscribe = subscribeChatEvents((ev) => {
      receivedEvents.push(ev);
    });

    // Tab 1 (Seller): counters initial $25,200 offer with $25,800
    const counteredThread = await respondToThreadOffer(
      "thr-seed-corolla",
      "ofr-seed-101",
      {
        action: "counter",
        actorRole: "seller",
        actorName: "Kazanchis Verified Motors",
        counterAmountUsd: 25800,
      },
    );
    const counterOffer = counteredThread.messages.find(
      (m) => m.offer?.proposedBy === "seller" && m.offer.status === "pending",
    )!.offer!;
    expect(counterOffer.amountUsd).toBe(25800);

    // Tab 2 (Buyer): accepts counter offer -> status becomes deal_agreed
    const agreedThread = await respondToThreadOffer(
      "thr-seed-corolla",
      counterOffer.offerId,
      {
        action: "accept",
        actorRole: "buyer",
        actorName: "Guest Shopper",
      },
    );
    expect(agreedThread.status).toBe("deal_agreed");
    expect(agreedThread.agreedPriceUsd).toBe(25800);
    await waitFor(() => {
      expect(receivedEvents.some((e) => e.type === "thread_updated")).toBe(true);
    });

    // Read receipt propagation
    const readThread = await markChatThreadRead("thr-seed-corolla", "seller");
    expect(readThread.unreadBySeller).toBe(0);
    unsubscribe();

    // Buyer visits /checkout?threadId=...&offerId=... and pays agreed price ($25,800 on contact_seller Corolla)
    const corolla = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
    render(
      <Phase5TestShell
        initialEntries={[
          `/checkout?threadId=thr-seed-corolla&offerId=${encodeURIComponent(
            counterOffer.offerId,
          )}`,
        ]}
      >
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route
            path="/order-confirmation/:id"
            element={<div>Escrow Confirmation Landed</div>}
          />
        </Routes>
      </Phase5TestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Escrow Offer Handoff · Negotiated Deal Locked/),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Paying agreed price of \$25,800/)).toBeInTheDocument();

    // Fill demo contact/address and complete Express Pay Escrow checkout
    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Details/i }));
    fireEvent.click(screen.getByRole("button", { name: /Shop Pay/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Escrow Confirmation Landed"),
      ).toBeInTheDocument();
    });

    // Thread & offer now linked to created order and locked against double-payment
    const paidThread = await getChatThreadById("thr-seed-corolla");
    expect(paidThread.status).toBe("paid");
    expect(paidThread.linkedOrderId).toBeTruthy();

    await expect(
      createOrder({
        customerEmail: "guest@example.com",
        acceptedOffer: {
          threadId: "thr-seed-corolla",
          offerId: counterOffer.offerId,
          listingId: corolla._id,
          agreedPriceUsd: 25800,
        },
        orderItems: [
          {
            productId: corolla._id,
            sku: `AGREED-${counterOffer.offerId}`,
            name: corolla.name,
            size: "Agreed Deal",
            color: "Negotiated",
            quantity: 1,
            price: 25800,
            image: corolla.images![0].url,
          },
        ],
        subtotal: 25800,
        discount: 0,
        shippingCost: 0,
        tax: 2064,
        totalPrice: 27864,
      }),
    ).rejects.toMatchObject({ status: 409, code: "OFFER_ALREADY_PAID" });
  });

  it("renders MessagesInboxPage with Seller Accept -> Pay Agreed Price handoff & Scam-Warning Interstitial", async () => {
    const scamCheck = detectOffPlatformScamRisk(
      "Please send deposit via wire transfer outside rabbit",
    );
    expect(scamCheck.isRisky).toBe(true);
    expect(scamCheck.matchedTriggers.length).toBeGreaterThanOrEqual(2);

    render(
      <Phase5TestShell initialEntries={["/messages/thr-seed-corolla"]}>
        <Routes>
          <Route path="/messages/:threadId" element={<MessagesInboxPage />} />
          <Route path="/checkout" element={<div>Handoff Checkout Route</div>} />
        </Routes>
      </Phase5TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText("Marketplace Inbox")).toBeInTheDocument();
    });

    // Switch to Seller View to accept Buyer's pending $25,200 offer inline
    fireEvent.click(screen.getByRole("button", { name: "Seller View" }));
    fireEvent.click(screen.getByRole("button", { name: /Accept Offer/i }));

    await waitFor(() => {
      expect(
        screen.getAllByRole("link", { name: /Pay Agreed Price/i }).length,
      ).toBeGreaterThan(0);
    });

    // Scam-warning interstitial surfaces in real time while drafting risky text
    const input = screen.getByLabelText("Chat message input");
    fireEvent.change(input, {
      target: { value: "Pay via whatsapp outside rabbit instead" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Off-Platform Payment Warning/,
    );

    // Send a safe photo attachment + clean message
    await sendChatMessage("thr-seed-corolla", {
      senderRole: "seller",
      kind: "text",
      text: "Service log photo uploaded.",
      attachments: [
        {
          url: "https://example.com/service.jpg",
          kind: "image",
          caption: "Service Book",
        },
      ],
    });
    await waitFor(() => {
      expect(screen.getByText("Service log photo uploaded.")).toBeInTheDocument();
    });
  });

  it("exposes Trust Badge Legend, Member Since, Other Listings & Report -> Moderation Queue resolution", async () => {
    const corolla = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;

    render(
      <Phase5TestShell initialEntries={["/product/lst-car-001"]}>
        <ListingTrustPanel listing={corolla} />
      </Phase5TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Member since Apr 2026/)).toBeInTheDocument();
    });

    // Other listings from same seller shown cleanly
    expect(
      screen.getByText(/More from Kazanchis Verified Motors/),
    ).toBeInTheDocument();

    // Expand Trust Badge Legend explaining guarantees
    fireEvent.click(
      screen.getByRole("button", { name: /What badges guarantee/i }),
    );
    expect(screen.getByText("Rabbit Escrow Protection")).toBeInTheDocument();
    expect(
      screen.getByText(/Government ID, trade license, and Telebirr/),
    ).toBeInTheDocument();

    // Open Report Listing modal and file report into moderation queue
    fireEvent.click(screen.getByRole("button", { name: /Report listing/i }));
    fireEvent.change(screen.getByLabelText("Details for Moderator Review"), {
      target: { value: "Asking off-platform advance fee in bio" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Report/i }));

    await waitFor(async () => {
      const q = await getModerationQueue();
      expect(
        q.reports.some(
          (r) => r.details === "Asking off-platform advance fee in bio",
        ),
      ).toBe(true);
    });

    // Moderator reviews flagged listing report & pauses listing cleanly
    await login({ email: "admin@rabbitstore.com", password: "admin123" });
    render(
      <Phase5TestShell initialEntries={["/admin/moderation"]}>
        <Routes>
          <Route path="/admin/moderation" element={<ModerationQueuePage />} />
        </Routes>
      </Phase5TestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Asking off-platform advance fee in bio"),
      ).toBeInTheDocument();
    });

    const pauseButtons = screen.getAllByRole("button", {
      name: /Pause Listing & Resolve/i,
    });
    fireEvent.click(pauseButtons[0]);

    await waitFor(async () => {
      await expect(getListingById("lst-car-001")).rejects.toMatchObject({
        status: 404,
      });
    });
  });

  it("supports complete Escrow Hold -> Dispute -> Release & Refund workflow with timeline", async () => {
    // Disputing without a reason must fail validation
    await expect(
      transitionOrderEscrow("ORD-100242", {
        action: "dispute",
        reason: "",
      }),
    ).rejects.toMatchObject({ status: 400 });

    // Buyer opens dispute on held order ORD-100242
    const disputed = await transitionOrderEscrow("ORD-100242", {
      action: "dispute",
      reason: "Hem stitching defect upon delivery",
      actorName: "Guest Shopper",
    });
    expect(disputed.escrow?.status).toBe("disputed");
    expect(disputed.escrow?.timeline).toHaveLength(2);

    // Admin inspects & clicks Release Escrow via UI
    render(
      <Phase5TestShell>
        <EscrowTimelinePanel order={disputed} isAdminView />
      </Phase5TestShell>,
    );

    expect(
      screen.getByText("Dispute Under Admin Review"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Dispute reason: Hem stitching defect upon delivery/),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Release Escrow to Seller/i }),
    );

    await waitFor(async () => {
      const updated = await getOrderById("ORD-100242");
      expect(updated.escrow?.status).toBe("released");
      expect(updated.isDelivered).toBe(true);
      expect(updated.escrow?.timeline).toHaveLength(3);
    });

    // Refund path on a new held escrow order
    const phone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
    const freshOrder = await createOrder({
      customerEmail: "escrow-refund@example.com",
      paymentMethod: "Telebirr",
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Sara",
        lastName: "Hailu",
        address: "Bole",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
      },
      orderItems: [
        {
          productId: phone._id,
          sku: "S24-ULT-TITBLK-256GB",
          name: phone.name,
          size: "256GB",
          color: "Black",
          quantity: 1,
          price: 1050,
          image: phone.images?.[0]?.url || "https://example.com/phone.jpg",
          sellerId: phone.sellerId,
        },
      ],
      subtotal: 1050,
      discount: 0,
      shippingCost: 0,
      tax: 157.5,
      totalPrice: 1207.5,
    });
    expect(freshOrder.escrow?.status).toBe("held");

    const refunded = await transitionOrderEscrow(freshOrder._id, {
      action: "refund",
      reason: "Buyer & seller agreed to cancel prior to handoff",
      actorName: "Store Admin",
    });
    expect(refunded.escrow?.status).toBe("refunded");
    expect(refunded.status).toBe("Refunded");
    expect(refunded.refundedAmount).toBe(1207.5);
  });
});
