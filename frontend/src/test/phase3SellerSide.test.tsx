import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import { createOrder } from "../api/ordersApi.ts";
import { applyAsSeller, updateSellerVerification } from "../api/sellersApi.ts";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import BecomeSellerPage from "../pages/BecomeSellerPage.tsx";
import StorefrontPage from "../pages/StorefrontPage.tsx";
import ListingWizardPage from "../pages/seller/ListingWizardPage.tsx";
import SellerDashboardPage from "../pages/seller/SellerDashboardPage.tsx";
import type { BuyNowListing } from "../types/listing.ts";
import { buildCartLineItem } from "../utils/cartHelpers.ts";
import { calculateCheckoutSummary } from "../utils/checkoutHelpers.ts";

function SellerTestShell({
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

describe("Phase 3: Multi-vendor cart splitting & seller side", () => {
  it("splits a two-seller cart into 2 sub-orders with per-seller shipping and exact commission reconciliation", () => {
    const apparel = SEED_LISTINGS.find(
      (l) => l._id === "prod-004",
    ) as BuyNowListing; // Rabbit Flagship, $40
    const phone = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-001",
    ) as BuyNowListing; // Bole Tech Hub, $1050

    const shirtItem = buildCartLineItem(apparel, apparel.variants[0], 1); // $40 -> < $100 -> pays $10 shipping, 10% rate
    const phoneItem = buildCartLineItem(phone, phone.variants[0], 1); // $1050 -> >= $100 -> FREE shipping, 8% rate

    const summary = calculateCheckoutSummary({
      items: [shirtItem, phoneItem],
      appliedCoupon: {
        _id: "cpn-1",
        code: "WELCOME10",
        type: "percent",
        value: 10,
      },
      shippingMethodId: "standard",
      country: "Ethiopia",
    });

    expect(summary.vendorCount).toBe(2);
    expect(summary.subOrders).toHaveLength(2);

    const [rabbitSub, techSub] = summary.subOrders;
    expect(rabbitSub.sellerId).toBe("seller-rabbit");
    expect(techSub.sellerId).toBe("seller-techpulse");

    // Per-seller shipping evaluated independently ($36 < $100 -> $14 international std; $945 >= $100 -> $0 free)
    expect(rabbitSub.shippingCost).toBe(14);
    expect(techSub.shippingCost).toBe(0);
    expect(summary.shippingCost).toBe(14);

    // Sub-order totals reconcile identically to the parent order total
    const subOrderTotalSum = Number(
      summary.subOrders.reduce((acc, s) => acc + s.total, 0).toFixed(2),
    );
    expect(subOrderTotalSum).toBe(summary.total);

    // Platform commissions + seller net payouts reconcile identically to discounted subtotal
    const reconciledNetAndFees = Number(
      (summary.totalPlatformCommission + summary.totalSellerNetPayout).toFixed(2),
    );
    expect(reconciledNetAndFees).toBe(summary.discountedSubtotal);

    // Distinct category commission rates respected: 10% fashion ($3.60) + 8% electronics ($75.60)
    expect(rabbitSub.platformCommission).toBe(3.6);
    expect(techSub.platformCommission).toBe(75.6);
    expect(summary.totalPlatformCommission).toBe(79.2);
  });

  it("persists split subOrders via MSW POST /api/orders across multiple sellers", async () => {
    const order = await createOrder({
      customerEmail: "multi@example.com",
      paymentMethod: "Card",
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Sara",
        lastName: "Bekele",
        address: "Bole Road",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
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
          image: "https://example.com/tee.jpg",
          sellerId: "seller-rabbit",
          sellerName: "Rabbit Flagship",
          categoryId: "top-wear",
        },
        {
          productId: "lst-phone-001",
          sku: "S24-ULT-TITBLK-256GB",
          name: "Samsung Galaxy S24 Ultra 5G (Factory Unlocked)",
          size: "256GB",
          color: "Black",
          quantity: 1,
          price: 1050,
          image: "https://example.com/phone.jpg",
          sellerId: "seller-techpulse",
          sellerName: "Bole Tech Hub",
          categoryId: "smartphones",
        },
      ],
      subtotal: 1090,
      discount: 0,
      shippingCost: 14,
      tax: 163.5,
      totalPrice: 1267.5,
    });

    expect(order.subOrders).toHaveLength(2);
    expect(order.subOrders![0].sellerId).toBe("seller-rabbit");
    expect(order.subOrders![1].sellerId).toBe("seller-techpulse");
    expect(order.subOrders![0].shippingCost).toBe(14);
    expect(order.subOrders![1].shippingCost).toBe(0);
    expect(order.totalPlatformCommission).toBe(88); // 40 * 10% + 1050 * 8%
  });

  it("handles Become a Seller application and full verification state transitions", async () => {
    const user = await login({
      email: "guest@example.com",
      password: "password123",
    });

    const draft = await applyAsSeller({
      userId: user._id,
      ownerName: user.name,
      storeName: "Merkato Mobile Gear",
      accountType: "individual",
      bio: "Original chargers, cases, and adapters.",
      city: "bole",
      phone: "+251-911-332211",
      payoutMethod: {
        type: "telebirr",
        accountName: user.name,
        accountNumber: "+251911332211",
      },
      submitForReview: false,
    });
    expect(draft.verificationStatus).toBe("draft");

    const submitted = await applyAsSeller({
      userId: user._id,
      ownerName: user.name,
      storeName: "Merkato Mobile Gear",
      accountType: "individual",
      bio: "Original chargers, cases, and adapters.",
      city: "bole",
      phone: "+251-911-332211",
      payoutMethod: {
        type: "telebirr",
        accountName: user.name,
        accountNumber: "+251911332211",
      },
      submitForReview: true,
    });
    expect(submitted.verificationStatus).toBe("pending_review");

    const rejected = await updateSellerVerification(
      submitted._id,
      "rejected",
      "Phone format incomplete",
    );
    expect(rejected.verificationStatus).toBe("rejected");
    expect(rejected.verificationReason).toBe("Phone format incomplete");

    const verified = await updateSellerVerification(submitted._id, "verified");
    expect(verified.verificationStatus).toBe("verified");

    render(
      <SellerTestShell initialEntries={["/become-seller"]}>
        <Routes>
          <Route path="/become-seller" element={<BecomeSellerPage />} />
        </Routes>
      </SellerTestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText("Verified Seller")).toBeInTheDocument();
    });
  });

  it("renders Progressive Listing Wizard with live card preview updating as seller types", async () => {
    const user = await login({
      email: "guest@example.com",
      password: "password123",
    });
    await applyAsSeller({
      userId: user._id,
      ownerName: user.name,
      storeName: "Live Preview Store",
      accountType: "individual",
      bio: "Testing wizard store",
      city: "bole",
      phone: "+251-911-112233",
      payoutMethod: {
        type: "telebirr",
        accountName: user.name,
        accountNumber: "+251911112233",
      },
      submitForReview: true,
    });

    render(
      <SellerTestShell initialEntries={["/seller/listings/new"]}>
        <Routes>
          <Route path="/seller/listings/new" element={<ListingWizardPage />} />
        </Routes>
      </SellerTestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Choose Category & Transaction Flow"),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));
    fireEvent.change(screen.getByLabelText("Listing Title"), {
      target: { value: "Nothing Phone 2a Live Preview" },
    });

    // Live Card Preview reflects keystroke immediately
    expect(
      screen.getByText("Nothing Phone 2a Live Preview"),
    ).toBeInTheDocument();
  });

  it("renders Seller Dashboard metrics, sub-orders, and reconciled earnings ledger", async () => {
    await login({
      email: "admin@rabbitstore.com",
      password: "admin123",
    });

    render(
      <SellerTestShell initialEntries={["/seller/dashboard"]}>
        <Routes>
          <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
        </Routes>
      </SellerTestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText("Rabbit Flagship")).toBeInTheDocument();
    });
    expect(screen.getByText("Net Seller Payout")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Earnings Ledger/i }));
    expect(
      screen.getByText("Earnings Ledger (Gross − Platform Fee = Net Payout)"),
    ).toBeInTheDocument();
    expect(screen.getByText(/SUB-ORD-100241-RBT/)).toBeInTheDocument();
  });

  it("renders public Storefront at /store/:slug with Goods, Services & Reviews tabs", async () => {
    render(
      <SellerTestShell initialEntries={["/store/addis-rapid-plumbing"]}>
        <Routes>
          <Route path="/store/:slug" element={<StorefrontPage />} />
        </Routes>
      </SellerTestShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Addis Rapid Plumbing Co." }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Verified Seller")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Services \(1\)/i }));
    expect(
      screen.getByText("Licensed Residential Plumbing & Water Pump Service"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Reviews/i }));
    expect(
      screen.getByText(/No customer reviews recorded for this store/),
    ).toBeInTheDocument();
  });
});
