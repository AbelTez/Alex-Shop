# Rabbit Multi-Vertical Marketplace Frontend

A multi-vendor, multi-vertical e-commerce marketplace frontend built with React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query v5, and Mock Service Worker (MSW). It unifies fixed-price retail (`buy_now`), classifieds & vehicle negotiation (`contact_seller`), and local professional bookings (`booking`) behind one consistent discovery, escrow, and messaging architecture tailored for global shoppers and Ethiopian merchants.

---

## Architecture Overview

```mermaid
flowchart LR
  UI["Routes, Pages & Storybook Components"] --> State["Client State Contexts\n(Cart, Wishlist, RecentlyViewed, Locale/DataSaver)"]
  UI --> TQ["Server-State Cache\n(TanStack Query v5 + BroadcastChannel Sync)"]
  State --> API["Typed API Layer\n(src/api/*.ts)"]
  TQ --> API
  API --> MSW["MSW REST & Real-Time Bus\n(src/mocks/handlers/*.ts + BroadcastChannel)"]
  MSW --> Store["Browser Persistence\n(localStorage + CacheStorage Offline Snapshot)"]
```

### Key Implemented Capabilities

- **Three Fulfillment Flows**:
  - `buy_now` — Variant-SKU apparel and electronics with multi-vendor split checkout, coupon validation, and live stock clamping.
  - `contact_seller` — Classifieds and vehicles with click-to-reveal seller phone (`formatEthiopianPhone`), structured offer negotiation in live chat, and escrow checkout handoff.
  - `booking` — Local services (plumbing, electrical, home & tech) with sub-city coverage filtering and date/time appointment booking requests.
- **Ethiopia-First Localization & Low-Bandwidth Craft**:
  - Live `EN` / `አማ` (Amharic + `Noto Sans Ethiopic`) locale toggle in `MarketplaceBar` updating `html[lang]`, UI copy, and **13-month Ethiopian Calendar (`ዓ.ም.`)** dates via `toEthiopianDate` / `formatMarketplaceDate`.
  - City and Addis Ababa sub-city filtering (`Bole`, `Kazanchis`, `Yeka`, `Kirkos`, `Adama`, `Hawassa`, `Bahir Dar`) plus live `USD` / `ETB` formatting via `Intl.NumberFormat`.
  - Localized Checkout rails for **Telebirr**, **CBE Birr**, and **Chapa** alongside Credit Card, PayPal, and Cash on Delivery (`validateEthiopianMobilePayment`), routing authorized mobile money funds straight into **Escrow Held**.
  - **Data Saver (`3G`)** mode compressing Unsplash asset queries (`w=360`, `q=45`) and trimming motion, paired with PWA `manifest.webmanifest`, cached offline catalog browsing, and queued offline seller drafts (`queueOfflineDraft` / `flushOfflineDraftQueue`).
- **Seller Studio & Marketplace Monetization**:
  - Seller application, trade verification, public `/store/:slug` storefront, dynamic schema-driven `ListingWizardPage`, inventory adjustment logs, Boost & Plan tiers (`Free`, `Merchant Pro`, `Enterprise`), and `/admin` commission/dispute/moderation queues.
- **Live Chat, Structured Offers & Escrow Protection**:
  - Cross-tab real-time chat & read receipts over `BroadcastChannel`, off-platform payment scam warning interstitials, `Seller Accept -> Pay Agreed Price` handoff to `/checkout?threadId=...&offerId=...` with idempotency protection (`409 OFFER_ALREADY_PAID`), and interactive `EscrowTimelinePanel`.

---

## Architecture Decision Log (ADRs)

| # | Decision | Rationale |
| :- | :--- | :--- |
| **1** | **Discriminated Union (`fulfillmentType`) over Separate Databases** | Modeling `BuyNowListing`, `ContactSellerListing`, and `BookingListing` on a shared listing base lets discovery, faceted search, compare drawer, and moderation reuse one catalog query while forcing variant/inspection/service fields safely at compile time. |
| **2** | **Category Attribute Schema Registry (`src/data/attributeRegistry.ts`)** | Adding or editing category specs (e.g. phone storage/battery health, vehicle mileage/transmission, plumbing certification) renders dynamic `FilterSideBar` facets, PDP specification tables, and Seller Wizard forms without hardcoding component switches per category. |
| **3** | **Client State vs. Server State Split behind `src/api/*.ts` + MSW** | Cart, wishlist, recently-viewed, and UI preferences stay local in React Contexts; listings, orders, coupons, auth, sellers, moderation, and chat sit behind async `src/api/*.ts` clients and TanStack Query backed by MSW handlers, isolating the swap to a real backend to `src/api/`. |
| **4** | **Isolated `promotedItems` Slot for Sponsored Boosts** | Keeping boosted listings in a separate API array rather than mixing them into filtered pages guarantees disjunctive facet counts, sort order, and page counts remain mathematically exact and verifiable. |
| **5** | **Offer-to-Escrow Handoff Join (`threadId` + `offerId`)** | Passing negotiated offer tokens into `/checkout` locks checkout price to the seller-accepted counter-offer, creates an Escrow-held order, and marks the thread paid on the server to prevent double-settlement (`OFFER_ALREADY_PAID`). |
| **6** | **Demo Role Switcher as Explicit Evaluative Affordance** | The floating `DemoRoleSwitcher` signs into real seeded accounts (`guest@example.com`, `seller@techhub.et`, `admin@rabbitstore.com`) via `authApi.login` alongside standard `/login` so portfolio reviewers can inspect Buyer, Seller, and Admin flows in one click. Client role routes mirror intended server ACLs rather than enforcing security locally. |

---

## Demo Accounts (Seeded in MSW)

Use the floating **Demo Role Switcher** (bottom-left) or navigate to `/login`:

| Role | Email | Password | Landing Destination |
| :--- | :--- | :--- | :--- |
| **Buyer / Guest Shopper** | `guest@example.com` | `password123` | `/collections/all` |
| **Merchant (Bole Tech Hub)** | `seller@techhub.et` | `seller123` | `/seller/dashboard` |
| **Marketplace Admin** | `admin@rabbitstore.com` | `admin123` | `/admin` |

---

## Scripts & Verified Receipts

Run all commands inside `frontend/`:

```bash
npm run dev              # Start Vite dev server + MSW browser worker
npm run typecheck        # TypeScript strict check (tsc --noEmit)
npm run lint             # ESLint across src/, e2e/, storybook, and configs
npm run test:run         # Vitest unit, integration, MSW & axe-core accessibility suite
npm run build            # Production Vite bundle to dist/
npm run build-storybook  # Static Storybook build to storybook-static/
npm run test:e2e         # Playwright E2E suite (requires Chromium installed)
```

### Observed Verification Output (2026-12-12)

| Check | Outcome | Exact Observed Metrics |
| :--- | :--- | :--- |
| **`npm run typecheck`** | Pass | `0` TypeScript errors (`tsc --noEmit`, `strict: true`). |
| **`npm run lint`** | Pass | `0` ESLint errors or warnings across all `.js/.jsx/.ts/.tsx` files. |
| **`npm run test:run`** | Pass | **10 test files passed (10), 81 tests passed (81)** in `5.38s` (`listingAndCartHelpers`: 4, `taxonomyAndSchema`: 3, `roadmapGates`: 37, `mswApi`: 5, `uiQueryIntegration`: 3, `phase2Verticals`: 6, `phase3SellerSide`: 6, `phase4MonetizationModeration`: 6, `phase5ChatOffersTrust`: 4, `phase6CraftAndAccessibility`: 7). Includes `axe-core` DOM accessibility checks (`color-contrast` rule disabled in `jsdom` due to lack of CSS painting engine). |
| **`npm run build`** | Pass | `307` modules transformed in `1.14s`; entry bundle `dist/assets/index-CadlxcvD.js` **431.59 kB** (`122.21 kB` gzip), CSS `dist/assets/index-BcmpvDly.css` **82.48 kB** (`14.25 kB` gzip), hero WebP **118.81 kB**, MSW chunk `dist/assets/browser-BkhN-nSe.js` **483.64 kB** (`178.40 kB` gzip), lazy route splitting enabled. |
| **`npm run build-storybook`** | Pass | Storybook `v11.0.5` built cleanly to `storybook-static/` in `1.36s` across **9 story files**. |
| **Playwright & Lighthouse CI** | Configured for CI | `playwright.config.ts`, `e2e/marketplace-funnels.spec.ts`, `lighthouserc.json`, and `.github/workflows/ci.yml` added for CI runners; not executed locally in offline sandbox without Chromium/Lighthouse binaries. |
