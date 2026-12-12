# Build roadmap

Phases are ordered by dependency, not by preference: Phase 1 rewrites assumptions
that every later phase encodes, so doing it late means doing it twice. Each phase
has a gate — a concrete, checkable condition — rather than a vague finish line.

| Phase | Scope | Gate | Status |
| --- | --- | --- | --- |
| 0 | Storefront foundation, checkout, admin, SEO, images, a11y baseline | Lint clean, build passing, images under budget | ✅ Complete |
| 1 | TypeScript, listing discriminator, attribute registry, TanStack Query + MSW, design tokens + Storybook | `tsc --noEmit` clean; a new category needs only a data change; Storybook builds | ✅ Complete |
| 2 | Three verticals end to end (phone / car / plumber), dynamic facets, location, currency | All three fulfillment flows browse → detail → correct primary action | ✅ Complete |
| 3 | Seller onboarding, listing wizard, dashboard, storefront, multi-vendor cart split | A two-seller cart yields two sub-orders whose totals and commission reconcile to the parent | ✅ Complete |
| 4 | Commission rules, boost packages, plan tiers, moderation queue, payouts | Admin can set a take rate, approve a listing, sell a boost, and see all three revenue streams reconcile | ✅ Complete |
| 5 | Chat, structured offers, escrow, trust and reporting | An offer accepted in one tab produces a payable checkout in another | ✅ Complete |
| 6 | Performance budgets, full i18n coverage, WCAG audit, E2E, CI, docs | CI gates lint, types, unit, E2E and a performance budget — and the README shows the numbers | ✅ Core Verified (CI E2E/LHCI Pending Live Browser) |
| 7 | Trust Handshake, Cross-Flow Commerce & Grounded AI/RAG (Tracks 1–6D, Zero ML) | OTP/QR escrow release, diaspora mode, saved search/winner compare, reverse requests, cross-flow bundles, session-safe RAG without ML | 🚧 Tracks 1–5 Complete (Track 6 Pending) |

## Phase 6 detail

**Done**

- Consolidated 2-tier sticky desktop & mobile header (`Header` + `NavBar` + inline `SearchBar` + `MarketplaceBar` + portaled drawers) and non-horizontally-scrollable sticky desktop filter sidebar (`Collection` + `FilterSideBar`)
- Vitest + React Testing Library + `axe-core` WCAG structural/ARIA audits passing (10 test files, 84 tests) alongside `tsc --noEmit`, `eslint .`, production Vite build, and Storybook static build
- Localized Ethiopian payment rails UI (Telebirr, CBE Birr, Chapa) entering Escrow Held cleanly (`validateEthiopianMobilePayment`)
- Amharic/English (`EN` / `አማ`) with `Noto Sans Ethiopic`, 13-month Ethiopian Calendar (`ዓ.ም.`), `+251` phone formatting, Data Saver mode, PWA manifest, and offline draft queue
- Architecture README + 5 decision records in `docs/adr/`, Playwright E2E specs (`playwright.config.ts`, `e2e/*.spec.ts`), Lighthouse CI config (`lighthouserc.json`), and GitHub Actions workflow (`.github/workflows/ci.yml`)

**Outstanding**

- Execute Playwright (`npm run test:e2e`) and Lighthouse CI (`@lhci/cli`) in a live Chromium environment / GitHub Actions runner to publish 3G throttling & browser `color-contrast` numbers
- Finish full inner-page Amharic translations and remaining `.jsx` → `.tsx` migrations (or enable `checkJs`)
- Replace MSW (`public/mockServiceWorker.js`) with real HTTP response caching once a real backend replaces `src/mocks/handlers/*`

---

## Phase 7: Standout Marketplace Differentiators & Grounded AI/RAG (No Custom ML)

- **Baseline cleanup:** Consolidate duplicate `DemoRoleSwitcher.jsx`/`.tsx` and align E2E/README references cleanly.
- **Track 1 — 6-Digit OTP + SVG QR Escrow Handoff Verification:** Buyer receives 6-digit handoff PIN + SVG QR when Escrow is held; seller enters buyer PIN in `SellerDashboardPage` to atomically transition `held → released` live across tabs via `BroadcastChannel` (`INVALID_HANDOFF_PIN` on mismatch; seller snapshot omits PIN).
- **Track 2 — "Diaspora Buy-for-Family in Ethiopia" Mode:** Payer settles Checkout in `USD` while specifying a separate Ethiopian recipient name, `+251` mobile (`formatEthiopianPhone`), and sub-city for handoff tracking.
- **Track 3 — Saved-Search Alerts & Ranked Value Comparison:** URL filter watchlists with live drop/match alerts (`Collection.jsx`) + per-row spec winner highlights, landed cost, and category-median badges (`ComparisonDrawer.tsx`, pure TypeScript math).
- **Track 4 — Reverse Marketplace ("Post a Request" + Seller Quote Bidding):** ✅ Complete. Schema-driven buyer request form (`PostRequestPage`, reusing `attributeRegistry.ts` via the new shared `AttributeFieldset`) → buyer quote comparison with lowest/median/budget framing (`MyRequestsPage`) → seller bid feed (`seller/BuyerLeadsPage`) → accepted quote paid through the managed checkout, guarded by `409 DUPLICATE_QUOTE`, `409 REQUEST_CLOSED`, `409 QUOTE_NOT_ACCEPTED`, and `409 OFFER_ALREADY_PAID`. Delivered as a dedicated leads page rather than a tab inside the 900-line `SellerDashboardPage`, and as a structured quote card rather than a chat bubble.
- **Track 5 — Cross-Flow "Buy + Book" & Inspection Bundles:** ✅ Complete. Table-driven cross-flow pairings (`resolveCrossFlowBundles` in `bundleHelpers.ts`) match `buy_now` smartphones/laptops with discounted verified technician setup slots (`lst-setup-001` at `seller-setup-et`) and `contact_seller` vehicles (both on PDP `CrossFlowBundlePanel` and on agreed-offer Escrow checkout in `Checkout.jsx`) with discounted 120-point certified pre-purchase inspections (`lst-inspect-001` at `seller-inspect-et`). Multi-vendor checkout splitting automatically assigns `$0` shipping to service-only sub-orders, and `POST /api/orders` atomically creates confirmed `BookingRecord`s linked via `linkedOrderId` and `linkedListingId`, displayed across `OrderConfirmationPage` and `OrderDetailsPage` via `LinkedBookingsCard`.
- **Track 6A — Grounded AI API + RAG Boundary (`src/api/aiApi.ts` + `ragRetriever.ts`):** Deterministic local RAG over live listings, category schemas, verified reviews, and platform rules + optional `sessionStorage` BYOK / proxy seam (never bundles keys in `VITE_*`; obeys `Data Saver` and `AbortSignal`).
- **Track 6B — Buyer AI:** Natural-language English/Amharic search-to-filter parser + citation-grounded Listing Q&A & Comparison Verdict.
- **Track 6C — Seller AI:** Unstructured note/photo → schema-validated `ListingWizardPage` auto-fill + grounded `ChatThreadPanel` draft replies.
- **Track 6D — Admin AI:** Policy-RAG moderation risk triage & dispute timeline brief inside `ModerationQueuePage` (strictly advisory, human-in-the-loop only).

## Deliberately not built

- **Real payments.** Telebirr, CBE Birr, and Chapa appear as checkout options and
  settle nothing. Wiring them needs a backend and a merchant account.
- **Server-side authorization.** `AdminRoute` and `ProtectedRoute` are UI
  affordances; the code says so. Every role check must be redone server-side.
- **Blended ad ranking.** Promoted listings stay out of organic ranking on purpose
  — see [ADR 0005](adr/0005-promoted-listings-outside-organic-ranking.md).
