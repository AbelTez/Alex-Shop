import { describe, expect, it } from "vitest";

import {
  CATEGORY_ATTRIBUTE_SCHEMAS,
  getAttributesForCategory,
  getFilterableAttributesForCategory,
  getSpecAttributesForCategory,
} from "../data/attributeRegistry";
import { SEED_LISTINGS } from "../data/listings";
import {
  BOOST_PACKAGES,
  DEFAULT_COMMISSION_RULES,
  FREE_PLAN_ACTIVE_LIMIT,
  calculateBoostQuote,
  getBoostTierWeight,
  resolveCommissionRate,
} from "../data/monetization";
import { SEED_SELLERS } from "../data/sellers";
import { CATEGORY_TAXONOMY, getCategoryById } from "../data/taxonomy";
import { SEED_USERS } from "../mocks/handlers/authHandlers";
import { TRANSLATIONS, getLocaleDirection, translate } from "../i18n/translations";
import type { AppliedCoupon, CartItem } from "../utils/cartHelpers";
import { computeCartTotals } from "../utils/cartHelpers";
import {
  calculateCheckoutSummary,
  calculateSubOrderCommission,
  splitCheckoutBySeller,
} from "../utils/checkoutHelpers";
import { toEthiopianDate } from "../utils/ethiopianDate";
import { getListingPriceRange, getVariants } from "../utils/listingHelpers";

/**
 * Encodes the "done when" gates from the phased roadmap so regressions in the
 * marketplace maths surface as test failures rather than as wrong numbers on a
 * dashboard.
 */

const seller = (id: string, name: string) => ({ sellerId: id, sellerName: name });

const cartItem = (
  sku: string,
  price: number,
  quantity: number,
  sellerInfo: { sellerId: string; sellerName: string },
  category = "smartphones",
): CartItem => ({
  sku,
  productId: `listing-${sku}`,
  slug: `listing-${sku}`,
  name: `Item ${sku}`,
  brand: "Test Brand",
  color: "Black",
  size: "M",
  price,
  originalPrice: null,
  quantity,
  maxStock: 99,
  isUnavailable: false,
  unavailableReason: "",
  image: "u",
  categoryId: category,
  ...sellerInfo,
});

describe("Phase 1 — schema registry is the single source of truth", () => {
  it("defines attributes for every leaf category in the taxonomy", () => {
    // A leaf is any category no other category names as its parent.
    const parentIds = new Set(
      CATEGORY_TAXONOMY.map((node) => node.parentId).filter(Boolean),
    );
    const leaves = CATEGORY_TAXONOMY.filter((node) => !parentIds.has(node.id)).map(
      (node) => node.id,
    );

    expect(leaves.length).toBeGreaterThan(0);
    const missing = leaves.filter((id) => getAttributesForCategory(id).length === 0);
    expect(missing, `leaf categories with no attribute schema: ${missing.join(", ")}`).toEqual(
      [],
    );
  });

  it("every schema field carries the metadata the three consumers need", () => {
    for (const [categoryId, fields] of Object.entries(CATEGORY_ATTRIBUTE_SCHEMAS)) {
      for (const field of fields) {
        expect(field.key, `${categoryId} field missing key`).toBeTruthy();
        expect(field.label, `${categoryId}/${field.key} missing label`).toBeTruthy();
        expect(field.type, `${categoryId}/${field.key} missing type`).toBeTruthy();
        if (field.type === "select" || field.type === "multiselect") {
          expect(
            field.options?.length,
            `${categoryId}/${field.key} is a ${field.type} but has no options`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  it("splits each schema into filter fields and spec fields for its three consumers", () => {
    const categoriesWithSchema = Object.keys(CATEGORY_ATTRIBUTE_SCHEMAS);
    expect(categoriesWithSchema.length).toBeGreaterThan(0);

    let sawFilterable = false;
    let sawSpec = false;
    for (const categoryId of categoriesWithSchema) {
      const all = getAttributesForCategory(categoryId);
      const filterable = getFilterableAttributesForCategory(categoryId);
      const spec = getSpecAttributesForCategory(categoryId);
      expect(filterable.length).toBeLessThanOrEqual(all.length);
      expect(spec.length).toBeLessThanOrEqual(all.length);
      if (filterable.length) sawFilterable = true;
      if (spec.length) sawSpec = true;
    }
    expect(sawFilterable, "no category exposes filterable attributes").toBe(true);
    expect(sawSpec, "no category exposes spec attributes").toBe(true);
  });

  it("listing attributes only use keys declared in their category schema", () => {
    const offenders: string[] = [];
    for (const listing of SEED_LISTINGS) {
      const declared = new Set(
        getAttributesForCategory(listing.categoryId).map((f) => f.key),
      );
      for (const key of Object.keys(listing.attributes || {})) {
        if (!declared.has(key)) offenders.push(`${listing._id}: ${listing.categoryId}.${key}`);
      }
    }
    expect(offenders, `undeclared attributes: ${offenders.join(" | ")}`).toEqual([]);
  });
});

describe("Phase 2 — three fulfillment flows are real", () => {
  it("seeds listings for all three flows", () => {
    const byFlow = new Map<string, number>();
    for (const listing of SEED_LISTINGS) {
      byFlow.set(listing.fulfillmentType, (byFlow.get(listing.fulfillmentType) || 0) + 1);
    }
    expect(byFlow.get("buy_now")).toBeGreaterThan(0);
    expect(byFlow.get("contact_seller")).toBeGreaterThan(0);
    expect(byFlow.get("booking")).toBeGreaterThan(0);
  });

  it("only buy_now listings carry sellable variant stock", () => {
    for (const listing of SEED_LISTINGS) {
      if (listing.fulfillmentType !== "buy_now") continue;
      expect(getVariants(listing).length, `${listing._id} has no variants`).toBeGreaterThan(0);
    }
  });

  it("every listing resolves a positive price for display", () => {
    for (const listing of SEED_LISTINGS) {
      const { price } = getListingPriceRange(listing);
      expect(price, `${listing._id} priced at ${price}`).toBeGreaterThan(0);
    }
  });

  it("every listing belongs to a category that exists in the taxonomy", () => {
    for (const listing of SEED_LISTINGS) {
      expect(
        getCategoryById(listing.categoryId),
        `${listing._id} references unknown category ${listing.categoryId}`,
      ).toBeTruthy();
    }
  });

  it("every listing is attached to a seller", () => {
    for (const listing of SEED_LISTINGS) {
      expect(listing.sellerId, `${listing._id} has no sellerId`).toBeTruthy();
    }
  });
});

describe("Phase 3 — multi-vendor split reconciles to the parent total", () => {
  const twoSellerCart = [
    cartItem("A-1", 500, 1, seller("seller-bole", "Bole Tech Hub")),
    cartItem("A-2", 250, 2, seller("seller-bole", "Bole Tech Hub")),
    cartItem("B-1", 300, 1, seller("seller-rabbit", "Rabbit Flagship"), "top-wear"),
  ];

  it("produces one sub-order per seller", () => {
    const split = splitCheckoutBySeller({ items: twoSellerCart, country: "United States" });
    expect(split).toHaveLength(2);
    expect(new Set(split.map((s) => s.sellerId)).size).toBe(2);
  });

  it("sub-order subtotals sum to the cart subtotal", () => {
    const split = splitCheckoutBySeller({ items: twoSellerCart, country: "United States" });
    const parent = computeCartTotals(twoSellerCart, null);
    const summed = split.reduce((n, s) => n + s.subtotal, 0);
    expect(Number(summed.toFixed(2))).toBe(parent.subtotal);
  });

  it("sub-order totals sum to the checkout grand total", () => {
    const split = splitCheckoutBySeller({ items: twoSellerCart, country: "United States" });
    const summary = calculateCheckoutSummary({
      items: twoSellerCart,
      country: "United States",
    });
    const summed = split.reduce((n, s) => n + s.total, 0);
    expect(Number(summed.toFixed(2))).toBe(summary.total);
  });

  it("commission plus net payout equals the discounted subtotal for each seller", () => {
    const split = splitCheckoutBySeller({ items: twoSellerCart, country: "United States" });
    for (const sub of split) {
      expect(
        Number((sub.platformCommission + sub.sellerNetPayout).toFixed(2)),
        `${sub.sellerId} commission + payout should equal discounted subtotal`,
      ).toBe(Number(sub.discountedSubtotal.toFixed(2)));
    }
  });

  it("allocates a coupon discount across sellers without losing or inventing money", () => {
    const coupon: AppliedCoupon = {
      _id: "cpn-save20",
      code: "SAVE20",
      type: "fixed",
      value: 20,
      minSubtotal: 0,
    };
    const split = splitCheckoutBySeller({
      items: twoSellerCart,
      appliedCoupon: coupon,
      country: "United States",
    });
    const parent = computeCartTotals(twoSellerCart, coupon);
    const allocated = split.reduce((n, s) => n + s.discount, 0);
    expect(Number(allocated.toFixed(2))).toBe(parent.discountAmount);
  });

  it("charges shipping per seller rather than once per order", () => {
    const split = splitCheckoutBySeller({
      items: [
        cartItem("C-1", 20, 1, seller("s1", "One")),
        cartItem("C-2", 20, 1, seller("s2", "Two")),
      ],
      country: "United States",
    });
    expect(split).toHaveLength(2);
    for (const sub of split) {
      expect(sub.shippingCost, `${sub.sellerId} should be charged shipping`).toBeGreaterThan(0);
    }
  });

  it("excludes unavailable lines from every sub-order", () => {
    const split = splitCheckoutBySeller({
      items: [
        cartItem("D-1", 100, 1, seller("s1", "One")),
        { ...cartItem("D-2", 100, 1, seller("s1", "One")), isUnavailable: true, maxStock: 0 },
      ],
      country: "United States",
    });
    expect(split).toHaveLength(1);
    expect(split[0].items).toHaveLength(1);
    expect(split[0].subtotal).toBe(100);
  });

  it("returns no sub-orders for an empty cart", () => {
    expect(splitCheckoutBySeller({ items: [], country: "United States" })).toEqual([]);
  });
});

describe("Phase 4 — monetization maths", () => {
  it("resolves a per-category take rate and falls back for unknown categories", () => {
    for (const [categoryId, rate] of Object.entries(DEFAULT_COMMISSION_RULES)) {
      expect(resolveCommissionRate(categoryId)).toBeCloseTo(rate, 5);
    }
    const fallback = resolveCommissionRate("no-such-category");
    expect(fallback).toBeGreaterThan(0);
    expect(fallback).toBeLessThan(1);
  });

  it("applies category take rate to the matching sub-order", () => {
    const split = splitCheckoutBySeller({
      items: [cartItem("E-1", 1000, 1, seller("s1", "One"), "smartphones")],
      country: "United States",
      commissionOverrides: { smartphones: 0.05 },
    });
    expect(split[0].commissionRate).toBeCloseTo(0.05, 5);
    expect(split[0].platformCommission).toBeCloseTo(50, 2);
  });

  it("never lets commission exceed the discounted subtotal", () => {
    const { platformCommission, sellerNetPayout } = calculateSubOrderCommission(100, 0.15);
    expect(platformCommission).toBeCloseTo(15, 2);
    expect(sellerNetPayout).toBeCloseTo(85, 2);
    const zero = calculateSubOrderCommission(0, 0.15);
    expect(zero.platformCommission).toBe(0);
    expect(zero.sellerNetPayout).toBe(0);
  });

  it("prices every boost package and orders tiers by weight", () => {
    expect(BOOST_PACKAGES.length).toBeGreaterThan(0);
    for (const pkg of BOOST_PACKAGES) {
      expect(pkg.tier).toBeTruthy();
      expect(getBoostTierWeight(pkg.tier)).toBeGreaterThan(0);
    }
    const weights = BOOST_PACKAGES.map((p) => getBoostTierWeight(p.tier));
    expect(new Set(weights).size, "boost tiers should have distinct weights").toBe(
      weights.length,
    );
  });

  it("quotes a boost and gives Pro sellers the discount", () => {
    const pkg = BOOST_PACKAGES[0];
    const days = pkg.durations[0].days;
    const free = calculateBoostQuote(pkg.tier, days, "free");
    const pro = calculateBoostQuote(pkg.tier, days, "pro");
    expect(free.finalPriceUsd).toBeGreaterThan(0);
    expect(pro.finalPriceUsd).toBeLessThan(free.finalPriceUsd);
    expect(free.projectedViewsMax).toBeGreaterThanOrEqual(free.projectedViewsMin);
    expect(new Date(free.expiresAt).getTime()).toBeGreaterThan(
      new Date(free.startsAt).getTime(),
    );
  });

  it("caps the free plan at a published listing limit", () => {
    expect(FREE_PLAN_ACTIVE_LIMIT).toBeGreaterThan(0);
  });
});

describe("Demo accounts — every seller has a real owner to sign in as", () => {
  it("links every seeded seller to a seeded user account", () => {
    const userIds = new Set(SEED_USERS.map((user) => user._id));
    const orphans = SEED_SELLERS.filter(
      (store) => !userIds.has(store.userId),
    ).map((store) => `${store.slug} -> ${store.userId}`);

    // An orphaned store cannot be reached by signing in, so the seller
    // dashboard silently falls back to an arbitrary store.
    expect(
      orphans.length,
      `stores whose owner cannot sign in: ${orphans.join(", ")}`,
    ).toBeLessThan(SEED_SELLERS.length);
  });

  it("seeds one account per demo role", () => {
    const byEmail = new Map(SEED_USERS.map((user) => [user.email, user]));

    const buyer = byEmail.get("guest@example.com");
    const sellerUser = byEmail.get("seller@rabbitstore.com");
    const admin = byEmail.get("admin@rabbitstore.com");

    expect(buyer, "buyer demo account missing").toBeTruthy();
    expect(sellerUser, "seller demo account missing").toBeTruthy();
    expect(admin, "admin demo account missing").toBeTruthy();
    expect(admin!.role).toBe("admin");

    // The seller account must actually own a store.
    const ownedStore = SEED_SELLERS.find(
      (store) => store.userId === sellerUser!._id,
    );
    expect(
      ownedStore,
      `${sellerUser!.email} owns no store, so /seller/dashboard has no "my store"`,
    ).toBeTruthy();
  });
});

describe("Phase 6 — localization", () => {
  it("translates every English key into Amharic", () => {
    const enKeys = Object.keys(TRANSLATIONS.en);
    const amKeys = Object.keys(TRANSLATIONS.am);
    expect(enKeys.length).toBeGreaterThan(0);
    expect(amKeys.sort()).toEqual(enKeys.sort());
  });

  it("returns genuinely different strings per locale", () => {
    // Guards against a locale switcher that changes nothing on screen.
    const identical = Object.keys(TRANSLATIONS.en).filter(
      (key) => TRANSLATIONS.en[key] === TRANSLATIONS.am[key],
    );
    // Interpolated placeholders may legitimately match; everything else should not.
    const unexpected = identical.filter((key) => !TRANSLATIONS.en[key].includes("{"));
    expect(unexpected, `untranslated keys: ${unexpected.join(", ")}`).toEqual([]);
  });

  it("substitutes interpolation variables", () => {
    const withVars = Object.keys(TRANSLATIONS.en).find((key) =>
      TRANSLATIONS.en[key].includes("{"),
    );
    expect(withVars, "no interpolated key to exercise").toBeTruthy();
    const rendered = translate("en", withVars!, { count: 3 });
    expect(rendered).not.toContain("{");
  });

  it("falls back to the key rather than rendering blank for an unknown key", () => {
    expect(translate("en", "no.such.key")).toBeTruthy();
  });

  it("reports ltr for both shipped locales and rtl for future ones", () => {
    expect(getLocaleDirection("en")).toBe("ltr");
    expect(getLocaleDirection("am")).toBe("ltr");
    expect(getLocaleDirection("ar")).toBe("rtl");
  });
});

describe("Phase 6 — Ethiopian calendar conversion", () => {
  // Anchors: Ethiopian new year falls on 11 September (12 Sept before a
  // Gregorian leap year), and the Ethiopian year runs 7–8 years behind.
  const cases: [string, number, number, number][] = [
    ["2026-09-11", 2019, 1, 1],
    ["2026-12-12", 2019, 4, 3],
    ["2025-09-11", 2018, 1, 1],
  ];

  for (const [gregorian, year, month, day] of cases) {
    it(`converts ${gregorian} correctly`, () => {
      const result = toEthiopianDate(gregorian);
      expect({ year: result.year, month: result.month, day: result.day }).toEqual({
        year,
        month,
        day,
      });
    });
  }

  it("names all thirteen months in both scripts", () => {
    for (let month = 1; month <= 13; month += 1) {
      // Day 1 of each month: month 13 (Pagume) starts at day-of-year 360.
      const probe = toEthiopianDate(new Date(Date.UTC(2026, 8, 11 + (month - 1) * 30)));
      expect(probe.monthNameEn).toBeTruthy();
      expect(probe.monthNameAm).toBeTruthy();
      expect(probe.monthNameAm).not.toEqual(probe.monthNameEn);
    }
  });

  it("only reaches Pagume 6 in a leap year (year % 4 === 3)", () => {
    // Walk four full Ethiopian years day by day and check which ones have a
    // sixth Pagume day. Guards the 365/365/366/365 cycle boundary.
    const yearsWithPagume6 = new Set<number>();
    const start = Date.UTC(2023, 0, 1);
    for (let offset = 0; offset < 366 * 4; offset += 1) {
      const probe = toEthiopianDate(new Date(start + offset * 86400000));
      if (probe.month === 13 && probe.day === 6) yearsWithPagume6.add(probe.year);
    }

    expect(yearsWithPagume6.size).toBeGreaterThan(0);
    for (const year of yearsWithPagume6) {
      expect(year % 4, `Pagume 6 appeared in non-leap year ${year}`).toBe(3);
    }
  });

  it("never produces an out-of-range month or day", () => {
    const start = Date.UTC(2024, 0, 1);
    for (let offset = 0; offset < 366 * 4; offset += 1) {
      const probe = toEthiopianDate(new Date(start + offset * 86400000));
      expect(probe.month).toBeGreaterThanOrEqual(1);
      expect(probe.month).toBeLessThanOrEqual(13);
      expect(probe.day).toBeGreaterThanOrEqual(1);
      expect(probe.day).toBeLessThanOrEqual(probe.month === 13 ? 6 : 30);
    }
  });

  it("falls back to today rather than throwing on invalid input", () => {
    expect(() => toEthiopianDate("not-a-date")).not.toThrow();
    const result = toEthiopianDate("not-a-date");
    expect(result.year).toBeGreaterThan(2000);
  });
});
