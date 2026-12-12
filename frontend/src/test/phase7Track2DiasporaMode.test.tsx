import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { useEffect, useRef } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import { createOrder } from "../api/ordersApi.ts";
import { getSellerDashboard } from "../api/sellersApi.ts";
import Checkout from "../components/Cart/Checkout.jsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { useCart } from "../context/cartContext.js";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { useMarketplace } from "../context/marketplaceContext.js";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import OrderConfirmationPage from "../pages/OrderConfirmationPage.jsx";
import SellerDashboardPage from "../pages/seller/SellerDashboardPage.tsx";
import { isBuyNowListing } from "../types/listing.ts";
import {
  buildDiasporaFamilyShareMessage,
  buildDiasporaShippingAddress,
  calculateCheckoutSummary,
  validateDiasporaRecipient,
} from "../utils/checkoutHelpers.ts";

function Track2TestShell({
  children,
  initialEntries = ["/checkout"],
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

function DiasporaCartSeed({ forceEtb = true }: { forceEtb?: boolean }) {
  const { addItem, itemCount } = useCart() as unknown as {
    addItem: (listing: unknown, variant: unknown, qty: number) => void;
    itemCount: number;
  };
  const { setCurrency } = useMarketplace();
  const seededRef = useRef(false);

  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    if (forceEtb) {
      setCurrency("ETB");
    }
    if (itemCount === 0) {
      const jacket = SEED_LISTINGS.find((p) => p._id === "prod-001");
      if (jacket && isBuyNowListing(jacket)) {
        addItem(jacket, jacket.variants[0], 1);
      }
    }
  }, [addItem, forceEtb, itemCount, setCurrency]);

  return null;
}

describe("Phase 7 Track 2: Diaspora Buy-for-Family in Ethiopia Mode", () => {
  it("validates Ethiopian +251 recipient phones, Addis sub-city rules, shipping projection, and share copy", () => {
    const invalid = validateDiasporaRecipient({
      enabled: true,
      recipientName: "T",
      recipientPhone: "12345",
      recipientCity: "Addis Ababa",
      recipientSubCity: "",
      recipientLandmark: "ab",
    });

    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.diasporaRecipientName).toBeTruthy();
    expect(invalid.errors.diasporaRecipientPhone).toBeTruthy();
    expect(invalid.errors.diasporaRecipientSubCity).toBeTruthy();
    expect(invalid.errors.diasporaLandmark).toBeTruthy();

    const valid = validateDiasporaRecipient({
      enabled: true,
      payerName: "Dawit Kebede",
      payerCountry: "United States",
      recipientName: "Tigist Alemu",
      recipientPhone: "0911234567",
      recipientRelationship: "Mother",
      recipientCity: "Addis Ababa",
      recipientSubCity: "Bole",
      recipientLandmark: "Bole Medhanialem, near Harmony Hotel",
    });

    expect(valid.isValid).toBe(true);
    expect(valid.normalized?.settlementCurrency).toBe("USD");
    expect(valid.normalized?.recipientPhone).toBe("+251 91 123 4567");

    const projected = buildDiasporaShippingAddress(valid.normalized!);
    expect(projected.country).toBe("Ethiopia");
    expect(projected.city).toBe("Addis Ababa");
    expect(projected.subCity).toBe("Bole");
    expect(projected.phone).toBe("+251 91 123 4567");

    const ethiopiaSummary = calculateCheckoutSummary({
      items: [
        {
          sku: "UT-BMB-BLK-S",
          productId: "prod-001",
          slug: "prod-001",
          name: "Urban Tailored Bomber Jacket",
          brand: "Rabbit",
          color: "Black",
          size: "S",
          price: 120,
          originalPrice: null,
          maxStock: 5,
          image: "",
          quantity: 1,
          isUnavailable: false,
          unavailableReason: "",
        },
      ],
      country: projected.country,
    });
    expect(ethiopiaSummary.taxRate).toBe(0.15);

    const smsText = buildDiasporaFamilyShareMessage({
      orderId: "ORD-777",
      handoffPin: "482913",
      recipientName: "Tigist Alemu",
      city: "Addis Ababa",
      subCity: "Bole",
      payerName: "Dawit Kebede",
    });
    expect(smsText).toContain("482 913");
    expect(smsText).toContain("Bole, Addis Ababa");
    expect(smsText).not.toContain("4242");
  });

  it("enforces MSW validation on malformed diaspora orders and surfaces safe recipient details on SellerDashboard snapshot", async () => {
    await expect(
      createOrder({
        customerEmail: "bad-diaspora@example.com",
        paymentMethod: "Card",
        isPaid: true,
        shippingMethod: "Standard Shipping",
        shippingAddress: {
          firstName: "A",
          lastName: "B",
          address: "Unknown",
          city: "Addis Ababa",
          postalCode: "1000",
          country: "Ethiopia",
        },
        diasporaOrder: {
          enabled: true,
          settlementCurrency: "USD",
          recipientName: "Tigist Alemu",
          recipientPhone: "bad-phone",
          recipientCity: "Addis Ababa",
          recipientSubCity: "",
          recipientLandmark: "Bole",
        },
        orderItems: [
          {
            productId: "prod-004",
            sku: "CW-TEE-WHT-S",
            name: "Organic Crewneck Tee",
            size: "S",
            color: "White",
            quantity: 1,
            price: 40,
            image: "",
            sellerId: "seller-rabbit",
            sellerName: "Rabbit Flagship",
          },
        ],
        subtotal: 40,
        discount: 0,
        shippingCost: 14,
        tax: 6,
        totalPrice: 60,
      }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    const created = await createOrder({
      customerEmail: "diaspora-api@example.com",
      paymentMethod: "Card •••• 4242",
      isPaid: true,
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Tigist",
        lastName: "Alemu",
        address: "Bole Medhanialem",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
      },
      diasporaOrder: {
        enabled: true,
        payerName: "Dawit Kebede",
        payerCountry: "Canada",
        settlementCurrency: "USD",
        recipientName: "Tigist Alemu",
        recipientPhone: "0911998877",
        recipientRelationship: "Mother",
        recipientCity: "Addis Ababa",
        recipientSubCity: "Bole",
        recipientLandmark: "Bole Medhanialem, House 12",
      },
      orderItems: [
        {
          productId: "prod-004",
          sku: "CW-TEE-WHT-S",
          name: "Organic Crewneck Tee",
          size: "S",
          color: "White",
          quantity: 1,
          price: 40,
          image: "",
          sellerId: "seller-rabbit",
          sellerName: "Rabbit Flagship",
        },
      ],
      subtotal: 40,
      discount: 0,
      shippingCost: 14,
      tax: 6,
      totalPrice: 60,
    });

    expect(created.settlementCurrency).toBe("USD");
    expect(created.diasporaOrder?.recipientPhone).toBe("+251 91 199 8877");
    expect(created.shippingAddress.country).toBe("Ethiopia");

    await login({ email: "admin@rabbitstore.com", password: "admin123" });
    const snapshot = await getSellerDashboard("rabbit-flagship");
    const matchingSub = snapshot.subOrders.find(
      (s) => s.parentOrderId === created._id,
    );
    expect(matchingSub?.diasporaRecipient).toMatchObject({
      recipientName: "Tigist Alemu",
      recipientPhone: "+251 91 199 8877",
      recipientCity: "Addis Ababa",
      recipientSubCity: "Bole",
      settlementCurrency: "USD",
    });
    expect("handoffPin" in (matchingSub || {})).toBe(false);
  });

  it("completes USD Diaspora Checkout even when UI browses ETB, renders Family Handoff Pass & seller notice, and passes axe-core", async () => {
    const { container, unmount } = render(
      <Track2TestShell initialEntries={["/checkout"]}>
        <DiasporaCartSeed forceEtb />
        <main>
          <h1>Checkout</h1>
          <Routes>
            <Route path="/checkout" element={<Checkout />} />
            <Route
              path="/order-confirmation/:id"
              element={<OrderConfirmationPage />}
            />
          </Routes>
        </main>
      </Track2TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Buy for Family in Ethiopia")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText("Buy for Family in Ethiopia"));
    fireEvent.click(
      screen.getByRole("button", { name: /Fill Sample Diaspora Order/i }),
    );

    await waitFor(() => {
      expect(
        screen.getAllByText(/Diaspora USD Settlement/i).length,
      ).toBeGreaterThanOrEqual(2);
      expect(
        screen.getByText(/Estimated Tax \(15% · Ethiopia\)/i),
      ).toBeInTheDocument();
    });

    // Local ET wallets & COD must be disabled when settling from abroad in USD
    expect(screen.getByRole("button", { name: /Telebirr/i })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Cash on Delivery/i }),
    ).toBeDisabled();

    // Summary displays USD despite storefront ETB toggle
    expect(screen.getByText(/Reference value in ETB:/i)).toBeInTheDocument();

    const checkoutA11y = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(checkoutA11y.violations).toEqual([]);

    fireEvent.change(screen.getByPlaceholderText("Alex Taylor"), {
      target: { value: "Dawit Kebede" },
    });
    fireEvent.change(screen.getByPlaceholderText("4242 4242 4242 4242"), {
      target: { value: "4242424242424242" },
    });
    fireEvent.change(screen.getByPlaceholderText("12/28"), {
      target: { value: "12/29" },
    });
    fireEvent.change(screen.getByPlaceholderText("123"), {
      target: { value: "123" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Place Diaspora USD Order/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Diaspora Buy-for-Family · Local Ethiopia Handoff/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Copy SMS \/ WhatsApp Pass for Tigist Alemu/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("+251 91 123 4567")).toBeInTheDocument();

    const confirmA11y = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(confirmA11y.violations).toEqual([]);
    unmount();

    // Seller sees Ethiopian family recipient & sub-city on SellerDashboardPage
    await login({ email: "admin@rabbitstore.com", password: "admin123" });
    render(
      <Track2TestShell initialEntries={["/seller/dashboard"]}>
        <main>
          <SellerDashboardPage />
        </main>
      </Track2TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /Sub-Orders \(/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("tab", { name: /Sub-Orders \(/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Diaspora USD Gift/i).length).toBeGreaterThanOrEqual(
        1,
      );
      expect(screen.getAllByText(/Tigist Alemu/).length).toBeGreaterThanOrEqual(1);
    });
  });
});
