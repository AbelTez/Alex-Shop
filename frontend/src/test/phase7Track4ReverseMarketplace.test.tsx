import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { useEffect, useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import {
  acceptSellerQuote,
  closeBuyerRequest,
  createBuyerRequest,
  getBuyerRequests,
  markQuotePaid,
  submitSellerQuote,
} from "../api/requestsApi.ts";
import { AuthProvider } from "../context/AuthContext.tsx";
import { CartProvider } from "../context/CartContext.jsx";
import { MarketplaceProvider } from "../context/MarketplaceContext.tsx";
import { OrderProvider } from "../context/OrderContext.tsx";
import { ProductProvider } from "../context/ProductContext.tsx";
import { WishlistProvider } from "../context/WishlistContext.jsx";
import {
  attachQuerySyncListeners,
  createAppQueryClient,
} from "../lib/queryClient.ts";
import MyRequestsPage from "../pages/MyRequestsPage.tsx";
import PostRequestPage from "../pages/PostRequestPage.tsx";
import {
  buildQuoteCheckoutLine,
  describeQuoteVsBudget,
  isRequestOpenForQuotes,
  resolveRequestStatus,
  summarizeQuotes,
  validateBuyerRequest,
  validateSellerQuote,
} from "../utils/requestHelpers.ts";

function Track4Shell({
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

const VALID_REQUEST = {
  title: "Need an unlocked Pixel 8 with 256GB",
  description:
    "Unlocked Pixel 8, 256GB, battery health above 90%, charger included, local warranty preferred.",
  categoryId: "smartphones",
  attributes: {
    condition: "Certified Refurbished",
    storageGb: "256",
    ramGb: "8",
  },
  budgetMinUsd: 500,
  budgetMaxUsd: 800,
  location: "bole",
};

describe("Phase 7 Track 4: reverse marketplace helpers", () => {
  it("validates a buyer request against the category attribute schema", () => {
    expect(validateBuyerRequest(VALID_REQUEST).isValid).toBe(true);

    const tooShort = validateBuyerRequest({ ...VALID_REQUEST, title: "Phone" });
    expect(tooShort.isValid).toBe(false);
    expect(tooShort.errors.title).toBeTruthy();

    const invertedBudget = validateBuyerRequest({
      ...VALID_REQUEST,
      budgetMinUsd: 900,
      budgetMaxUsd: 100,
    });
    expect(invertedBudget.errors.budgetMaxUsd).toBeTruthy();

    // Required schema fields surface with an attr_ prefix so the form can map
    // API errors straight back onto the generated inputs.
    const missingSpecs = validateBuyerRequest({
      ...VALID_REQUEST,
      attributes: {},
    });
    expect(missingSpecs.isValid).toBe(false);
    expect(
      Object.keys(missingSpecs.errors).some((key) => key.startsWith("attr_")),
    ).toBe(true);

    expect(
      validateBuyerRequest({ ...VALID_REQUEST, categoryId: "not-a-category" })
        .errors.categoryId,
    ).toBeTruthy();
  });

  it("validates seller quotes and allows bidding above the stated budget", () => {
    expect(
      validateSellerQuote({
        priceUsd: 700,
        leadTimeDays: 3,
        message: "Sealed unit with a 12-month warranty.",
      }).isValid,
    ).toBe(true);

    expect(validateSellerQuote({ priceUsd: 0, leadTimeDays: 3, message: "ok then" }).errors.priceUsd).toBeTruthy();
    expect(
      validateSellerQuote({ priceUsd: 10, leadTimeDays: 0, message: "ok then" })
        .errors.leadTimeDays,
    ).toBeTruthy();
    expect(
      validateSellerQuote({ priceUsd: 10, leadTimeDays: 2.5, message: "ok then" })
        .errors.leadTimeDays,
    ).toBeTruthy();
    expect(
      validateSellerQuote({ priceUsd: 10, leadTimeDays: 3, message: "short" })
        .errors.message,
    ).toBeTruthy();

    // A quote above budget is valid; the buyer decides. It is only labelled.
    const overBudget = validateSellerQuote({
      priceUsd: 5000,
      leadTimeDays: 3,
      message: "Above budget but brand new.",
    });
    expect(overBudget.isValid).toBe(true);
    expect(
      describeQuoteVsBudget({ priceUsd: 5000 }, { budgetMinUsd: 500, budgetMaxUsd: 800 }),
    ).toEqual({ label: "$4200 over budget", withinBudget: false });
    expect(
      describeQuoteVsBudget({ priceUsd: 650 }, { budgetMinUsd: 500, budgetMaxUsd: 800 })
        .withinBudget,
    ).toBe(true);
  });

  it("summarises a bid spread and ignores declined quotes", () => {
    const base = {
      requestId: "req-1",
      sellerName: "S",
      leadTimeDays: 2,
      message: "m",
      createdAt: "2026-12-01T00:00:00.000Z",
    };
    const spread = summarizeQuotes([
      { ...base, _id: "q1", sellerId: "s1", priceUsd: 900, status: "pending" },
      { ...base, _id: "q2", sellerId: "s2", priceUsd: 700, status: "pending" },
      { ...base, _id: "q3", sellerId: "s3", priceUsd: 800, status: "pending" },
      { ...base, _id: "q4", sellerId: "s4", priceUsd: 5, status: "declined" },
    ]);

    expect(spread.count).toBe(3);
    expect(spread.lowestUsd).toBe(700);
    expect(spread.highestUsd).toBe(900);
    expect(spread.medianUsd).toBe(800);
    expect(spread.acceptedQuote).toBeNull();
    expect(spread.isPaid).toBe(false);

    expect(summarizeQuotes([]).lowestUsd).toBeNull();
  });

  it("derives expiry without a background job", () => {
    const past = { status: "open" as const, expiresAt: "2020-01-01T00:00:00.000Z" };
    const future = { status: "open" as const, expiresAt: "2099-01-01T00:00:00.000Z" };

    expect(resolveRequestStatus(past)).toBe("expired");
    expect(resolveRequestStatus(future)).toBe("open");
    expect(isRequestOpenForQuotes(past)).toBe(false);
    expect(isRequestOpenForQuotes(future)).toBe(true);
    // A closed request is never reopened by its expiry date.
    expect(
      resolveRequestStatus({ status: "awarded", expiresAt: future.expiresAt }),
    ).toBe("awarded");
  });

  it("projects an accepted quote into a single billable checkout line", () => {
    const line = buildQuoteCheckoutLine(
      { _id: "req-9", title: "Need a Pixel 8", categoryId: "smartphones" },
      {
        _id: "quo-9",
        priceUsd: 712.5,
        sellerId: "seller-techpulse",
        sellerName: "Bole Tech Hub",
        sellerSlug: "bole-tech-hub",
      },
    );

    expect(line.sku).toBe("QUOTE-quo-9");
    expect(line.price).toBe(712.5);
    expect(line.quantity).toBe(1);
    expect(line.maxStock).toBe(1);
    expect(line.isUnavailable).toBe(false);
    expect(line.sellerId).toBe("seller-techpulse");
  });
});

describe("Phase 7 Track 4: request and quote API", () => {
  it("creates a request, rejects an invalid one with field errors, and lists it for its buyer", async () => {
    const created = await createBuyerRequest({
      ...VALID_REQUEST,
      buyerEmail: "guest@example.com",
      buyerName: "Guest Shopper",
    });

    expect(created._id).toBeTruthy();
    expect(created.status).toBe("open");
    expect(created.quotes).toEqual([]);

    await expect(
      createBuyerRequest({
        ...VALID_REQUEST,
        title: "no",
        buyerEmail: "guest@example.com",
      }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    const mine = await getBuyerRequests({ buyerEmail: "guest@example.com" });
    expect(mine.items.some((item) => item._id === created._id)).toBe(true);

    const someoneElse = await getBuyerRequests({ buyerEmail: "nobody@example.com" });
    expect(someoneElse.items).toHaveLength(0);
  });

  it("blocks a duplicate bid from one seller and refuses quotes on a closed request", async () => {
    const bid = {
      requestId: "req-100",
      sellerId: "seller-brandnew",
      sellerName: "Brand New Store",
      priceUsd: 800,
      leadTimeDays: 3,
      message: "Sealed unit, 12-month warranty included.",
    };

    const quote = await submitSellerQuote(bid);
    expect(quote.status).toBe("pending");

    await expect(submitSellerQuote(bid)).rejects.toMatchObject({
      status: 409,
      code: "DUPLICATE_QUOTE",
    });

    await closeBuyerRequest("req-100");
    await expect(
      submitSellerQuote({ ...bid, sellerId: "seller-other" }),
    ).rejects.toMatchObject({ status: 409, code: "REQUEST_CLOSED" });
  });

  it("declines competing bids on accept and guards double payment with 409 OFFER_ALREADY_PAID", async () => {
    // req-100 seeds two pending quotes from different sellers.
    const awarded = await acceptSellerQuote("quo-200");

    expect(awarded.status).toBe("awarded");
    expect(awarded.awardedQuoteId).toBe("quo-200");

    const accepted = awarded.quotes.find((q) => q._id === "quo-200");
    const rival = awarded.quotes.find((q) => q._id === "quo-201");
    expect(accepted?.status).toBe("accepted");
    expect(rival?.status).toBe("declined");

    const paid = await markQuotePaid("quo-200", "ORD-TEST-1");
    expect(paid.status).toBe("paid");
    expect(paid.orderId).toBe("ORD-TEST-1");

    // Reusing the checkout link must not bill the buyer twice.
    await expect(markQuotePaid("quo-200", "ORD-TEST-2")).rejects.toMatchObject({
      status: 409,
      code: "OFFER_ALREADY_PAID",
    });

    // Nor may an already-paid quote be re-accepted.
    await expect(acceptSellerQuote("quo-200")).rejects.toMatchObject({
      status: 409,
      code: "OFFER_ALREADY_PAID",
    });
  });

  it("refuses to pay a quote that was never accepted", async () => {
    await expect(markQuotePaid("quo-202")).rejects.toMatchObject({
      status: 409,
      code: "QUOTE_NOT_ACCEPTED",
    });
  });
});

describe("Phase 7 Track 4: buyer journey UI", () => {
  it("posts a schema-driven request and shows it with its quote spread, with no WCAG violations", async () => {
    const { container, unmount } = render(
      <Track4Shell initialEntries={["/requests/new"]}>
        <Routes>
          <Route path="/requests/new" element={<PostRequestPage />} />
          <Route path="/requests" element={<MyRequestsPage />} />
        </Routes>
      </Track4Shell>,
    );

    await screen.findByRole("heading", { level: 1, name: /post a request/i });

    // The sample filler exercises the generated attribute inputs.
    fireEvent.click(screen.getByRole("button", { name: /fill sample request/i }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/what are you looking for/i) as HTMLInputElement)
          .value,
      ).toMatch(/Pixel 8/),
    );

    const postAudit = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(postAudit.violations).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: /^post request$/i }));

    // Navigates to the buyer's request list on success.
    await screen.findByRole("heading", { level: 1, name: /my requests/i });
    // The new request appears as a heading; /Pixel 8/ also matches its body copy.
    expect(
      await screen.findByRole("heading", { level: 2, name: /Pixel 8/ }),
    ).toBeInTheDocument();

    unmount();
  });

  it("renders seeded quotes with lowest/median markers and an accept action", async () => {
    const { container } = render(
      <Track4Shell initialEntries={["/requests"]}>
        <Routes>
          <Route path="/requests" element={<MyRequestsPage />} />
        </Routes>
      </Track4Shell>,
    );

    await screen.findByRole("heading", { level: 1, name: /my requests/i });

    // req-100 seeds a $889 and a $975 quote.
    expect(await screen.findByText(/Bole Tech Hub/)).toBeInTheDocument();
    // Each request with bids marks its own cheapest quote, so there are several.
    expect((await screen.findAllByText(/lowest quote/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /accept quote/i }).length).toBeGreaterThan(0);
    // Lead time and budget framing come from the pure helpers.
    expect(screen.getAllByText(/ready in/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/within budget|over budget/i).length).toBeGreaterThan(0);

    const listAudit = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
    });
    expect(listAudit.violations).toEqual([]);
  });
});
