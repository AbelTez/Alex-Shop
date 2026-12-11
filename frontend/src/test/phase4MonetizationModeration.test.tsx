import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { login } from "../api/authApi.ts";
import {
  createListing,
  getListingById,
  getListings,
  updateListing,
} from "../api/listingsApi.ts";
import { bulkModerateListings, getModerationQueue } from "../api/moderationApi.ts";
import {
  getMonetizationDashboard,
  purchaseBoostPackage,
  requestSellerPayout,
  resolvePayoutRequest,
  updateCommissionRule,
  upgradeSellerPlan,
} from "../api/monetizationApi.ts";
import { createOrder } from "../api/ordersApi.ts";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { createAppQueryClient } from "../lib/queryClient.ts";
import Collection from "../pages/Collection.jsx";
import ModerationQueuePage from "../pages/admin/ModerationQueuePage.tsx";
import MonetizationManagement from "../pages/admin/MonetizationManagement.tsx";
import ListingWizardPage from "../pages/seller/ListingWizardPage.tsx";
import type { BuyNowListing } from "../types/listing.ts";
import { buildCartLineItem } from "../utils/cartHelpers.ts";
import { calculateCheckoutSummary } from "../utils/checkoutHelpers.ts";

function TestMarketplaceShell({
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

describe("Phase 4: Monetization, Boosts, Plan Tiers & Moderation", () => {
  it("keeps boosted listings in a separate promotedItems array so organic counts, pagination & facet badges remain exact", async () => {
    const beforeVehicles = await getListings({
      collection: "vehicles",
      limit: 12,
      page: 1,
    });
    expect(beforeVehicles.total).toBe(3);
    expect(beforeVehicles.promotedItems).toHaveLength(0);
    expect(beforeVehicles.facets.dynamicAttributes?.transmission?.Automatic).toBe(2);

    const boostRes = await purchaseBoostPackage({
      listingId: "lst-car-002",
      tier: "vip_spotlight",
      durationDays: 14,
      paymentMethod: "Telebirr",
    });
    expect(boostRes.boost.amountPaid).toBe(60);
    expect(boostRes.boost.projectedViewsMin).toBeGreaterThan(0);

    const afterVehicles = await getListings({
      collection: "vehicles",
      limit: 12,
      page: 1,
    });
    expect(afterVehicles.promotedItems).toHaveLength(1);
    expect(afterVehicles.promotedItems![0]._id).toBe("lst-car-002");
    expect(afterVehicles.promotedItems![0].activeBoost?.label).toBe(
      "Promoted · VIP",
    );
    // Organic invariants untouched
    expect(afterVehicles.total).toBe(3);
    expect(afterVehicles.items).toHaveLength(3);
    expect(afterVehicles.facets.dynamicAttributes?.transmission?.Automatic).toBe(2);

    // Non-matching filter does not inject irrelevant promoted listing
    const automaticOnly = await getListings({
      collection: "vehicles",
      attributes: { transmission: "Automatic" },
    });
    expect(automaticOnly.total).toBe(2);
    expect(automaticOnly.promotedItems).toHaveLength(0);

    render(
      <TestMarketplaceShell initialEntries={["/collections/vehicles"]}>
        <Routes>
          <Route path="/collections/:collection" element={<Collection />} />
        </Routes>
      </TestMarketplaceShell>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Promoted listings")).toBeInTheDocument();
    });
    expect(screen.getByText("Spotlighted in this view")).toBeInTheDocument();
    expect(screen.getByText("3 products")).toBeInTheDocument();
  });

  it("propagates configurable admin category commission rates live into checkout splits and order commission", async () => {
    const updatedRules = await updateCommissionRule("smartphones", 0.12);
    expect(
      updatedRules.find((r) => r.categoryId === "smartphones")?.rate,
    ).toBe(0.12);

    const phone = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-001",
    ) as BuyNowListing;
    const item = buildCartLineItem(phone, phone.variants[0], 1); // $1050

    const summary = calculateCheckoutSummary({
      items: [item],
      shippingMethodId: "standard",
      country: "Ethiopia",
    });
    // 12% of $1050 = $126 commission (up from default 8% = $84)
    expect(summary.totalPlatformCommission).toBe(126);
    expect(summary.totalSellerNetPayout).toBe(924);

    const order = await createOrder({
      customerEmail: "buyer-rate@example.com",
      paymentMethod: "Telebirr",
      shippingMethod: "Standard Shipping",
      shippingAddress: {
        firstName: "Hanna",
        lastName: "Tesfaye",
        address: "Bole",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
      },
      orderItems: [
        {
          productId: phone._id,
          sku: phone.variants[0].sku,
          name: phone.name,
          size: phone.variants[0].size,
          color: phone.variants[0].color,
          quantity: 1,
          price: phone.variants[0].price,
          image: phone.variants[0].images[0].url,
          sellerId: phone.sellerId,
          sellerName: phone.seller?.storeName,
          categoryId: phone.categoryId,
        },
      ],
      subtotal: 1050,
      discount: 0,
      shippingCost: 0,
      tax: 157.5,
      totalPrice: 1207.5,
    });
    expect(order.totalPlatformCommission).toBe(126);
  });

  it("enforces the 5-listing Free plan cap and unlocks unlimited publishing after Pro upgrade", async () => {
    const templatePhone = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-001",
    ) as BuyNowListing;

    // Bole Tech Hub (`seller-techpulse`) starts on Free with 3/5 published phones
    for (let idx = 1; idx <= 2; idx += 1) {
      const created = await createListing({
        name: `Test Free Slot Phone #${idx}`,
        categoryId: "smartphones",
        category: "Smartphones",
        sellerId: "seller-techpulse",
        status: "published",
        variants: [
          {
            ...templatePhone.variants[0],
            sku: `FREE-SLOT-${idx}`,
          },
        ],
      });
      expect(created.status).toBe("published");
    }

    // 6th active listing is blocked with 402 PLAN_LIMIT_REACHED
    await expect(
      createListing({
        name: "6th Blocked Phone",
        categoryId: "smartphones",
        category: "Smartphones",
        sellerId: "seller-techpulse",
        status: "published",
        variants: [{ ...templatePhone.variants[0], sku: "FREE-SLOT-6" }],
      }),
    ).rejects.toMatchObject({ status: 402, code: "PLAN_LIMIT_REACHED" });

    // Saving a draft always remains allowed so work is never lost
    const savedDraft = await createListing({
      name: "6th Saved Draft Phone",
      categoryId: "smartphones",
      category: "Smartphones",
      sellerId: "seller-techpulse",
      status: "draft",
      variants: [{ ...templatePhone.variants[0], sku: "FREE-DRAFT-6" }],
    });
    expect(savedDraft.status).toBe("draft");

    // Upgrade Bole Tech Hub to Merchant Pro
    const upgradeRes = await upgradeSellerPlan({
      sellerId: "seller-techpulse",
      billingCycle: "monthly",
      paymentMethod: "Telebirr",
    });
    expect(upgradeRes.seller.planTier).toBe("pro");
    expect(upgradeRes.subscription.amountPaid).toBe(29);

    // Publishing the previously blocked draft now succeeds
    const publishedAfterUpgrade = await updateListing(savedDraft._id, {
      status: "published",
    });
    expect(publishedAfterUpgrade.status).toBe("published");
  });

  it("opens the designed Paywall upgrade prompt in ListingWizardPage when hitting the 5-listing Free cap", async () => {
    await login({ email: "guest@example.com", password: "password123" });
    // Create a store for guest user & pre-fill 5 published listings via API
    const { applyAsSeller } = await import("../api/sellersApi.ts");
    const seller = await applyAsSeller({
      userId: "usr-customer-1",
      ownerName: "Guest Shopper",
      storeName: "Cap Test Electronics",
      accountType: "individual",
      bio: "Testing Free cap UX",
      city: "bole",
      phone: "+251-911-223344",
      payoutMethod: {
        type: "telebirr",
        accountName: "Guest Shopper",
        accountNumber: "+251911223344",
      },
      submitForReview: true,
    });

    const template = SEED_LISTINGS.find(
      (l) => l._id === "lst-phone-001",
    ) as BuyNowListing;
    for (let i = 1; i <= 5; i += 1) {
      await createListing({
        name: `Quota Phone ${i}`,
        categoryId: "smartphones",
        category: "Smartphones",
        sellerId: seller._id,
        status: "published",
        variants: [{ ...template.variants[0], sku: `CAP-${i}` }],
      });
    }

    render(
      <TestMarketplaceShell initialEntries={["/seller/listings/new"]}>
        <Routes>
          <Route path="/seller/listings/new" element={<ListingWizardPage />} />
          <Route
            path="/seller/dashboard"
            element={<div>Dashboard Landed</div>}
          />
        </Routes>
      </TestMarketplaceShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Starter Free Plan · 5 \/ 5 active slots used/),
      ).toBeInTheDocument();
    });

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));
    fireEvent.change(screen.getByLabelText("Listing Title"), {
      target: { value: "6th Paywall Phone" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Blocked until Pro upgrade" },
    });
    // Step 2 -> Step 3 (Category Specs: fill required Smartphone fields)
    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));
    fireEvent.change(screen.getByLabelText(/Condition/i), {
      target: { value: "Brand New" },
    });
    fireEvent.change(screen.getByLabelText(/Storage/i), {
      target: { value: "256" },
    });
    fireEvent.change(screen.getByLabelText(/RAM/i), {
      target: { value: "8" },
    });
    // Step 3 -> Step 4
    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));

    fireEvent.click(screen.getByRole("button", { name: /Publish Listing/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Unlock Unlimited Listings for Cap Test Electronics/),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Save as Draft Instead")).toBeInTheDocument();
  });

  it("supports bulk moderation queue actions with mandatory reasons and immutable audit trail", async () => {
    const queueBefore = await getModerationQueue();
    expect(queueBefore.stats.pendingListings).toBeGreaterThanOrEqual(2);
    expect(queueBefore.stats.pendingSellers).toBeGreaterThanOrEqual(1);

    // Rejecting without reason must fail validation
    await expect(
      bulkModerateListings({
        listingIds: ["lst-draft-mod-001"],
        action: "reject",
        reason: "",
      }),
    ).rejects.toMatchObject({ status: 400 });

    // Reject draft with explicit reason -> audit entry written, still non-public
    const rejectRes = await bulkModerateListings({
      listingIds: ["lst-draft-mod-001"],
      action: "reject",
      reason: "Odometer photo missing",
    });
    expect(rejectRes.updatedListings[0].moderationStatus).toBe("rejected");
    expect(rejectRes.auditLog[0].reason).toBe("Odometer photo missing");

    // Approve remaining pending draft -> becomes publicly reachable + audit logged
    const approveRes = await bulkModerateListings({
      listingIds: ["lst-draft-mod-002"],
      action: "approve",
      reason: "Trade certificate verified",
    });
    expect(approveRes.updatedListings[0].status).toBe("published");
    expect(approveRes.auditLog[0].action).toBe("approve_listing");

    const liveListing = await getListingById("lst-draft-mod-002");
    expect(liveListing.status).toBe("published");

    render(
      <TestMarketplaceShell initialEntries={["/admin/moderation"]}>
        <Routes>
          <Route path="/admin/moderation" element={<ModerationQueuePage />} />
        </Routes>
      </TestMarketplaceShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Moderation Queue & Audit Log"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Odometer photo missing")).toBeInTheDocument();
    expect(screen.getByText("Trade certificate verified")).toBeInTheDocument();
  });

  it("handles payout requests & approvals and reconciles all three revenue streams on MonetizationManagement", async () => {
    // Request valid payout from remaining seller-rabbit balance ($40.50 available)
    await expect(
      requestSellerPayout({ sellerId: "seller-rabbit", amount: 5000 }),
    ).rejects.toMatchObject({ status: 409, code: "INSUFFICIENT_BALANCE" });

    const reqPayout = await requestSellerPayout({
      sellerId: "seller-rabbit",
      amount: 25,
      note: "Settlement batch B",
    });
    expect(reqPayout.status).toBe("pending");

    const settled = await resolvePayoutRequest(reqPayout._id, {
      status: "paid",
      payoutReference: "CBE-REF-777",
    });
    expect(settled.status).toBe("paid");
    expect(settled.payoutReference).toBe("CBE-REF-777");

    // Verify all 3 revenue streams reconcile mathematically
    const dash = await getMonetizationDashboard();
    const sumOfStreams = Number(
      (
        dash.revenue.commissionRevenue +
        dash.revenue.promotionRevenue +
        dash.revenue.subscriptionRevenue
      ).toFixed(2),
    );
    expect(sumOfStreams).toBe(dash.revenue.totalPlatformRevenue);
    // Initial seed: 21.50 commission + 72.00 boosts + 29.00 subscription = 122.50
    expect(dash.revenue.commissionRevenue).toBe(21.5);
    expect(dash.revenue.promotionRevenue).toBe(72);
    expect(dash.revenue.subscriptionRevenue).toBe(29);
    expect(dash.revenue.totalPlatformRevenue).toBe(122.5);

    render(
      <TestMarketplaceShell initialEntries={["/admin/monetization"]}>
        <Routes>
          <Route
            path="/admin/monetization"
            element={<MonetizationManagement />}
          />
        </Routes>
      </TestMarketplaceShell>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Monetization & Revenue Streams"),
      ).toBeInTheDocument();
    });
    // Total appears both in KPI hero card and reconciliation proof
    const kpiSummary = within(
      screen.getByLabelText("Revenue by stream summary"),
    );
    expect(kpiSummary.getByText("$122.50")).toBeInTheDocument();
    expect(kpiSummary.getByText("$21.50")).toBeInTheDocument();
    expect(kpiSummary.getByText("$72.00")).toBeInTheDocument();
    expect(kpiSummary.getByText("$29.00")).toBeInTheDocument();
    expect(screen.getAllByText("$122.50")).toHaveLength(2);
    expect(screen.getByText(/Ref: CBE-REF-777/)).toBeInTheDocument();
  });
});
