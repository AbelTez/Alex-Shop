import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import {
  createOrder,
  getOrderById,
  transitionOrderEscrow,
} from "../api/ordersApi.ts";
import { getSellerDashboard } from "../api/sellersApi.ts";
import EscrowTimelinePanel from "../components/Marketplace/EscrowTimelinePanel.tsx";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { createAppQueryClient } from "../lib/queryClient.ts";
import OrderConfirmationPage from "../pages/OrderConfirmationPage.jsx";
import SellerDashboardPage from "../pages/seller/SellerDashboardPage.tsx";
import {
  buildEscrowHandoffPayload,
  formatHandoffPin,
  generateQrMatrix,
  parseEscrowHandoffInput,
} from "../utils/qrSvg.ts";

function Track1TestShell({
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

describe("Phase 7 Track 1: 6-Digit OTP + SVG QR Escrow Handoff", () => {
  it("formats, encodes, and validates handoff PINs, QR tokens, and deterministic 21x21 QR matrices", () => {
    expect(formatHandoffPin("482913")).toBe("482 913");
    expect(parseEscrowHandoffInput("482 913")).toBe("482913");
    expect(parseEscrowHandoffInput("482-913")).toBe("482913");

    const token = buildEscrowHandoffPayload("ORD-100242", "482913");
    expect(token).toBe("RABBIT-HANDOFF:ORD-100242:482913");
    expect(parseEscrowHandoffInput(token, "ORD-100242")).toBe("482913");
    expect(parseEscrowHandoffInput(token, "ORD-OTHER")).toBe("");

    const matrix = generateQrMatrix(token, 21);
    expect(matrix).toHaveLength(21);
    expect(matrix[0]).toHaveLength(21);
    // Top-left 7x7 finder outer ring + center dot
    expect(matrix[0][0]).toBe(true);
    expect(matrix[3][3]).toBe(true);
    expect(matrix[1][1]).toBe(false);
    // Exact determinism on same payload
    expect(generateQrMatrix(token, 21)).toEqual(matrix);
  });

  it("initializes order handoff PIN, omits PIN from seller dashboard snapshot, and releases escrow only on matching PIN", async () => {
    const order = await createOrder({
      customerEmail: "handoff-buyer@example.com",
      paymentMethod: "Telebirr",
      isPaid: true,
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Abebe",
        lastName: "Bikila",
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
      ],
      subtotal: 40,
      discount: 0,
      shippingCost: 10,
      tax: 6,
      totalPrice: 56,
    });

    const buyerPin = order.escrow?.handoffPin || "";
    expect(buyerPin).toMatch(/^\d{6}$/);
    expect(order.escrow?.handoffToken).toBe(
      `RABBIT-HANDOFF:${order._id}:${buyerPin}`,
    );

    // Security check: seller sub-order snapshot exposes escrow status, never buyer's secret PIN
    const snapshot = await getSellerDashboard("rabbit-flagship");
    const matchingSub = snapshot.subOrders.find(
      (s) => s.parentOrderId === order._id,
    );
    expect(matchingSub).toBeDefined();
    expect(matchingSub?.parentEscrowStatus).toBe("held");
    expect("handoffPin" in (matchingSub as object)).toBe(false);

    // Wrong PIN must reject with 400 INVALID_HANDOFF_PIN and keep escrow held
    await expect(
      transitionOrderEscrow(order._id, {
        action: "verify_handoff",
        pin: buyerPin === "000000" ? "111111" : "000000",
        actorName: "Rabbit Flagship",
      }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_HANDOFF_PIN" });

    const stillHeld = await getOrderById(order._id);
    expect(stillHeld.escrow?.status).toBe("held");

    // Valid QR token releases escrow cleanly
    const released = await transitionOrderEscrow(order._id, {
      action: "verify_handoff",
      pin: order.escrow?.handoffToken,
      actorName: "Rabbit Flagship",
    });
    expect(released.escrow?.status).toBe("released");
    expect(released.escrow?.handoffVerifiedBy).toBe("Rabbit Flagship");
    expect(released.escrow?.handoffVerifiedAt).toBeTruthy();
    expect(released.escrow?.timeline.at(-1)?.note).toContain(
      "6-digit buyer handoff PIN verified",
    );
  });

  it("renders Buyer Handoff Pass (6-digit PIN + QR) and lets Seller verify PIN in SellerDashboardPage to release escrow", async () => {
    const heldOrder = await getOrderById("ORD-100242");
    expect(heldOrder.escrow?.handoffPin).toBe("482913");

    const { container: buyerContainer, unmount: unmountBuyer } = render(
      <Track1TestShell>
        <main>
          <h1>Order Confirmation &amp; Escrow</h1>
          <OrderConfirmationPage />
          <EscrowTimelinePanel order={heldOrder} actorName="Guest Shopper" />
        </main>
      </Track1TestShell>,
    );

    expect(screen.getByText("482 913")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Handoff QR token for order ORD-100242" }),
    ).toBeInTheDocument();

    const a11y = await axe.run(buyerContainer, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11y.violations).toEqual([]);
    unmountBuyer();

    // Sign in as store seller/admin managing Rabbit Flagship sub-order for ORD-100242
    await login({ email: "admin@rabbitstore.com", password: "admin123" });
    render(
      <Track1TestShell initialEntries={["/seller/dashboard"]}>
        <main>
          <SellerDashboardPage />
        </main>
      </Track1TestShell>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Sub-Orders \(/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("tab", { name: /Sub-Orders \(/i }));

    const pinInput = await screen.findByLabelText(
      "Buyer handoff PIN for order ORD-100242",
    );
    fireEvent.change(pinInput, { target: { value: "482 913" } });
    fireEvent.click(
      screen.getAllByRole("button", { name: /Verify PIN & Release/i })[0],
    );

    await waitFor(async () => {
      const updated = await getOrderById("ORD-100242");
      expect(updated.escrow?.status).toBe("released");
      expect(updated.escrow?.handoffVerifiedAt).toBeTruthy();
    });

    await waitFor(() => {
      expect(screen.getByText(/Escrow released · PIN Verified/i)).toBeInTheDocument();
    });
  });
});
