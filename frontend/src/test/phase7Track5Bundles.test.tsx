import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { useEffect, useState } from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import { respondToThreadOffer } from "../api/chatApi.ts";
import { getBookingsForListing } from "../api/interactionsApi.ts";
import { createOrder, getOrderById, getOrders } from "../api/ordersApi.ts";
import { getBuyerRequestById } from "../api/requestsApi.ts";
import { getSellerDashboard } from "../api/sellersApi.ts";
import Checkout from "../components/Cart/Checkout.jsx";
import CrossFlowBundlePanel from "../components/Marketplace/CrossFlowBundlePanel.tsx";
import LinkedBookingsCard from "../components/Marketplace/LinkedBookingsCard.tsx";
import ProductDetails from "../components/Product/ProductDetails.jsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import {
  attachQuerySyncListeners,
  createAppQueryClient,
} from "../lib/queryClient.ts";
import OrderConfirmationPage from "../pages/OrderConfirmationPage.jsx";
import OrderDetailsPage from "../pages/OrderDetailsPage.jsx";
import SellerDashboardPage from "../pages/seller/SellerDashboardPage.tsx";
import type { BuyNowListing } from "../types/listing.ts";
import {
  buildBundledServiceCartItem,
  calculateBundleQuoteTotals,
  resolveCrossFlowBundles,
} from "../utils/bundleHelpers.ts";
import { buildCartLineItem } from "../utils/cartHelpers.ts";
import {
  calculateCheckoutSummary,
  splitCheckoutBySeller,
} from "../utils/checkoutHelpers.ts";

function Track5Shell({
  children,
  initialEntries = ["/"],
}: {
  children: React.ReactNode;
  initialEntries?: string[];
}) {
  const [client] = useState(() => createAppQueryClient());
  useEffect(() => attachQuerySyncListeners(client), [client]);

  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ProductProvider>
          <MarketplaceProvider>
            <OrderProvider>
              <WishlistProvider>
                <CartProvider>
                  <MemoryRouter initialEntries={initialEntries}>
                    {children}
                  </MemoryRouter>
                </CartProvider>
              </WishlistProvider>
            </OrderProvider>
          </MarketplaceProvider>
        </ProductProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function ProceedToCheckoutButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/checkout")}>
      Go to Checkout
    </button>
  );
}

describe("Track 4 regressions: Leads navigation & atomic quote settlement", () => {
  it("renders Buyer Leads link inside SellerDashboardPage", async () => {
    await login({
      email: "admin@rabbitstore.com",
      password: "admin123",
    });

    render(
      <Track5Shell initialEntries={["/seller/dashboard"]}>
        <Routes>
          <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
        </Routes>
      </Track5Shell>,
    );

    const leadsLink = await screen.findByRole("link", {
      name: /buyer leads/i,
    });
    expect(leadsLink).toHaveAttribute("href", "/seller/leads");
  });

  it("blocks pending quotes in Checkout UI and rejects them atomically in POST /api/orders", async () => {
    render(
      <Track5Shell initialEntries={["/checkout?requestId=req-102&quoteId=quo-202"]}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
        </Routes>
      </Track5Shell>,
    );

    expect(
      await screen.findByRole("heading", { name: /quote not ready for checkout/i }),
    ).toBeInTheDocument();

    const ordersBefore = await getOrders();

    // Direct API call against pending quote quo-202 must fail atomically before
    // any order record is written.
    await expect(
      createOrder({
        customerEmail: "buyer@example.com",
        paymentMethod: "Card •••• 4242",
        isPaid: true,
        shippingMethod: "Standard Shipping",
        shippingAddress: {
          firstName: "Hana",
          lastName: "Tesfaye",
          address: "Bole Road",
          city: "Addis Ababa",
          postalCode: "1000",
          country: "Ethiopia",
        },
        acceptedQuote: {
          requestId: "req-102",
          quoteId: "quo-202",
          sellerName: "CleanPipe Plumbing",
          quotedPriceUsd: 420,
        },
        orderItems: [
          {
            productId: "req-102",
            sku: "QUOTE-quo-202",
            name: "Pending Seller Quote",
            size: "Custom Offer",
            color: "Standard",
            quantity: 1,
            price: 420,
            image: "",
            sellerId: "seller-plumbing",
            sellerName: "CleanPipe Plumbing",
          },
        ],
        subtotal: 420,
        discount: 0,
        shippingCost: 0,
        tax: 0,
        totalPrice: 420,
      }),
    ).rejects.toMatchObject({ status: 409, code: "QUOTE_NOT_ACCEPTED" });

    const ordersAfter = await getOrders();
    expect(ordersAfter).toHaveLength(ordersBefore.length);
  });

  it("settles an accepted quote atomically inside POST /api/orders and blocks double settlement", async () => {
    const { acceptSellerQuote } = await import("../api/requestsApi.ts");
    await acceptSellerQuote("quo-200");

    const order = await createOrder({
      customerEmail: "buyer@example.com",
      paymentMethod: "Shop Pay Express",
      isPaid: true,
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Hana",
        lastName: "Tesfaye",
        address: "Bole Road",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
      },
      acceptedQuote: {
        requestId: "req-100",
        quoteId: "quo-200",
        sellerName: "Bole Tech Hub",
        quotedPriceUsd: 880,
      },
      orderItems: [
        {
          productId: "req-100",
          sku: "QUOTE-quo-200",
          name: "Samsung Galaxy S24 Ultra Quote",
          size: "Quote",
          color: "Bole Tech Hub",
          quantity: 1,
          price: 880,
          image: "",
          sellerId: "seller-techpulse",
          sellerName: "Bole Tech Hub",
        },
      ],
      subtotal: 880,
      discount: 0,
      shippingCost: 0,
      tax: 0,
      totalPrice: 880,
    });

    expect(order.acceptedQuote?.quoteId).toBe("quo-200");

    const updatedReq = await getBuyerRequestById("req-100");
    expect(updatedReq.status).toBe("awarded");
    const paidQuote = updatedReq.quotes.find((q) => q._id === "quo-200");
    expect(paidQuote?.status).toBe("paid");
    expect(paidQuote?.orderId).toBe(order._id);

    await expect(
      createOrder({
        customerEmail: "buyer@example.com",
        paymentMethod: "Shop Pay Express",
        isPaid: true,
        shippingMethod: "Standard Shipping",
        shippingAddress: {
          firstName: "Hana",
          lastName: "Tesfaye",
          address: "Bole Road",
          city: "Addis Ababa",
          postalCode: "1000",
          country: "Ethiopia",
        },
        acceptedQuote: {
          requestId: "req-100",
          quoteId: "quo-200",
          sellerName: "Bole Tech Hub",
          quotedPriceUsd: 880,
        },
        orderItems: [
          {
            productId: "req-100",
            sku: "QUOTE-quo-200",
            name: "Samsung Galaxy S24 Ultra Quote",
            size: "Quote",
            color: "Bole Tech Hub",
            quantity: 1,
            price: 880,
            image: "",
            sellerId: "seller-techpulse",
            sellerName: "Bole Tech Hub",
          },
        ],
        subtotal: 880,
        discount: 0,
        shippingCost: 0,
        tax: 0,
        totalPrice: 880,
      }),
    ).rejects.toMatchObject({ status: 409, code: "OFFER_ALREADY_PAID" });
  });
});

describe("Phase 7 Track 5: cross-flow bundle helpers & split math", () => {
  it("resolves buy_and_book for phones, inspection for vehicles, and none for apparel", () => {
    const phone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
    const car = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
    const apparel = SEED_LISTINGS.find((l) => l._id === "prod-001")!;

    const phoneBundles = resolveCrossFlowBundles(phone, SEED_LISTINGS);
    expect(phoneBundles).toHaveLength(1);
    expect(phoneBundles[0].bundleKind).toBe("buy_and_book");
    expect(phoneBundles[0].serviceListing._id).toBe("lst-setup-001");
    expect(phoneBundles[0].discountPercent).toBe(20);
    expect(phoneBundles[0].bundledServicePriceUsd).toBe(16);
    expect(phoneBundles[0].savingsUsd).toBe(4);

    const carBundles = resolveCrossFlowBundles(car, SEED_LISTINGS);
    expect(carBundles).toHaveLength(1);
    expect(carBundles[0].bundleKind).toBe("inspection");
    expect(carBundles[0].serviceListing._id).toBe("lst-inspect-001");
    expect(carBundles[0].discountPercent).toBe(15);
    expect(carBundles[0].bundledServicePriceUsd).toBe(38.25);

    const quote = calculateBundleQuoteTotals({
      primaryPriceUsd: 1050,
      offering: phoneBundles[0],
    });
    expect(quote.originalTotalUsd).toBe(1070);
    expect(quote.bundledTotalUsd).toBe(1066);
    expect(quote.savingsUsd).toBe(4);

    expect(resolveCrossFlowBundles(apparel, SEED_LISTINGS)).toEqual([]);
  });

  it("charges $0 shipping on service-only sub-orders and reconciles multi-vendor bundle totals", () => {
    const phone = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-001",
    ) as BuyNowListing;
    const phoneItem = buildCartLineItem(phone, phone.variants[0], 1);
    const [setupOffering] = resolveCrossFlowBundles(phone, SEED_LISTINGS);
    const setupItem = buildBundledServiceCartItem({
      primaryListing: phone,
      offering: setupOffering,
      slot: "Tomorrow · 03:00 PM",
      serviceArea: "Kirkos",
    });

    const summary = calculateCheckoutSummary({
      items: [phoneItem, setupItem],
      shippingMethodId: "standard",
      country: "Ethiopia",
    });

    const split = splitCheckoutBySeller({
      items: [phoneItem, setupItem],
      shippingMethodId: "standard",
      country: "Ethiopia",
    });

    expect(summary.vendorCount).toBe(2);
    expect(split).toHaveLength(2);
    const serviceSubOrder = split.find((s) => s.sellerId === "seller-setup-et")!;
    expect(serviceSubOrder).toBeDefined();
    expect(serviceSubOrder.shippingCost).toBe(0);
    expect(serviceSubOrder.shippingMethod).toBe("On-Site / Scheduled Service");
    expect(serviceSubOrder.subtotal).toBe(16);

    const subOrdersSubtotal = split.reduce((sum, s) => sum + s.subtotal, 0);
    expect(subOrdersSubtotal).toBe(1066);
    expect(summary.total).toBeGreaterThanOrEqual(subOrdersSubtotal);
  });
});

describe("Phase 7 Track 5: end-to-end Buy+Book & Vehicle Inspection checkout journeys", () => {
  it("adds phone + bundled setup slot from PDP, checks out into 2 seller sub-orders + confirmed booking, with 0 axe violations", async () => {
    const { container } = render(
      <Track5Shell initialEntries={["/product/lst-phone-001"]}>
        <Routes>
          <Route
            path="/product/:id"
            element={
              <>
                <ProductDetails />
                <ProceedToCheckoutButton />
              </>
            }
          />
          <Route path="/checkout" element={<Checkout />} />
          <Route
            path="/order-confirmation/:id"
            element={<OrderConfirmationPage />}
          />
          <Route path="/order/:id" element={<OrderDetailsPage />} />
        </Routes>
      </Track5Shell>,
    );

    await screen.findByRole("heading", {
      name: /Buy \+ Book Certified On-Site Setup/i,
    });

    fireEvent.change(screen.getByLabelText(/Service Sub-City/i), {
      target: { value: "Kirkos" },
    });
    fireEvent.change(screen.getByLabelText(/Appointment Slot/i), {
      target: { value: "Tomorrow · 03:00 PM" },
    });

    const pdpAudit = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(pdpAudit.violations).toEqual([]);

    fireEvent.click(
      screen.getByRole("button", { name: /Buy \+ Book Together/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Go to Checkout/i }));

    await waitFor(() => {
      expect(screen.getByText(/Split across 2 sellers/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Booking: Tomorrow · 03:00 PM · Kirkos/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Details/i }));
    fireEvent.click(screen.getByRole("button", { name: /Shop Pay/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /Confirmed Service & Inspection Bookings \(1\)/i,
        }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/Merchant Shipments \(2\)/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Tomorrow · 03:00 PM/).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Kirkos/).length).toBeGreaterThanOrEqual(1);

    const setupBookings = await getBookingsForListing("lst-setup-001");
    expect(
      setupBookings.some(
        (b) =>
          b.slot === "Tomorrow · 03:00 PM" &&
          b.serviceArea === "Kirkos" &&
          b.status === "confirmed" &&
          b.linkedListingId === "lst-phone-001" &&
          Boolean(b.linkedOrderId),
      ),
    ).toBe(true);

    const setupSnapshot = await getSellerDashboard("seller-setup-et");
    expect(setupSnapshot.bookings.length).toBeGreaterThanOrEqual(1);
    expect(setupSnapshot.subOrders.length).toBeGreaterThanOrEqual(1);
  });

  it("toggles Certified Pre-Purchase Inspection inside an agreed vehicle offer Escrow checkout and renders LinkedBookingsCard cleanly", async () => {
    const countered = await respondToThreadOffer(
      "thr-seed-corolla",
      "ofr-seed-101",
      {
        action: "counter",
        actorRole: "seller",
        actorName: "Kazanchis Verified Motors",
        counterAmountUsd: 25800,
      },
    );
    const sellerOffer = countered.messages.find(
      (m) => m.offer?.proposedBy === "seller" && m.offer.status === "pending",
    )!.offer!;

    await respondToThreadOffer("thr-seed-corolla", sellerOffer.offerId, {
      action: "accept",
      actorRole: "buyer",
      actorName: "Guest Shopper",
    });

    const { container } = render(
      <Track5Shell
        initialEntries={[
          `/checkout?threadId=thr-seed-corolla&offerId=${encodeURIComponent(
            sellerOffer.offerId,
          )}`,
        ]}
      >
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route
            path="/order-confirmation/:id"
            element={<OrderConfirmationPage />}
          />
        </Routes>
      </Track5Shell>,
    );

    const inspectionCheckbox = await screen.findByLabelText(
      /Add 120-Point Certified Pre-Purchase Vehicle Inspection/i,
    );
    fireEvent.click(inspectionCheckbox);

    await waitFor(() => {
      expect(screen.getByText(/Split across 2 sellers/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Inspection Hub/i), {
      target: { value: "Kazanchis" },
    });
    fireEvent.change(screen.getByLabelText(/Inspection Slot/i), {
      target: { value: "Tomorrow · 09:00 AM" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Fill Demo Details/i }));
    fireEvent.click(screen.getByRole("button", { name: /Shop Pay/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /Confirmed Service & Inspection Bookings \(1\)/i,
        }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/Merchant Shipments \(2\)/i)).toBeInTheDocument();

    const confAudit = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(confAudit.violations).toEqual([]);

    const inspectBookings = await getBookingsForListing("lst-inspect-001");
    const createdInspect = inspectBookings.find(
      (b) =>
        b.linkedListingId === "lst-car-001" &&
        b.slot === "Tomorrow · 09:00 AM" &&
        b.serviceArea === "Kazanchis",
    );
    expect(createdInspect).toBeDefined();
    expect(createdInspect?.linkedOrderId).toBeTruthy();

    // Confirm standalone OrderDetailsPage also displays the persisted linked booking.
    const persistedOrder = await getOrderById(createdInspect!.linkedOrderId!);
    expect(persistedOrder.linkedBookings).toHaveLength(1);

    const { container: detailsContainer } = render(
      <Track5Shell initialEntries={[`/order/${persistedOrder._id}`]}>
        <Routes>
          <Route path="/order/:id" element={<OrderDetailsPage />} />
        </Routes>
      </Track5Shell>,
    );

    expect(
      await screen.findByRole("heading", {
        name: /Confirmed Service & Inspection Bookings \(1\)/i,
      }),
    ).toBeInTheDocument();

    const standaloneCardAudit = await axe.run(detailsContainer, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(standaloneCardAudit.violations).toEqual([]);
  });

  it("exports shared bundle UI components cleanly without accessibility regressions", async () => {
    const car = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
    const { container } = render(
      <Track5Shell>
        <CrossFlowBundlePanel listing={car} primaryPriceUsd={26500} />
        <LinkedBookingsCard
          bookings={[
            {
              _id: "BKG-TEST-1",
              listingId: "lst-inspect-001",
              listingName: "120-Point Certified Pre-Purchase Vehicle Inspection",
              sellerId: "seller-inspect-et",
              slot: "Tomorrow · 09:00 AM",
              serviceArea: "Kazanchis",
              customerName: "Guest",
              customerEmail: "guest@example.com",
              customerPhone: "+251911000000",
              notes: "",
              quotedPrice: 38.25,
              currency: "USD",
              status: "confirmed",
              createdAt: new Date().toISOString(),
              linkedListingId: "lst-car-001",
              linkedOrderId: "ORD-TEST-1",
            },
          ]}
        />
      </Track5Shell>,
    );

    await screen.findByRole("heading", {
      name: /Pair Certified Pre-Purchase Inspection/i,
    });
    const audit = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(audit.violations).toEqual([]);
  });
});
