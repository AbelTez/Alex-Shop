# Rabbit Marketplace

A three-sided marketplace frontend for the Ethiopian market — a hybrid of Amazon's
managed checkout and Jiji's negotiable classifieds, with bookable services on top.
Buyers, merchants, and the platform owner each get their own side of the product.

Built as a frontend-only application: the entire API is served by
[MSW](https://mswjs.io/) in a service worker, so the deployed demo is a static site
with no backend process. Pointing it at a real API is one environment variable.

```
Frontend: React 19 · TypeScript · Vite · TanStack Query · Tailwind 4
Testing:  Vitest + React Testing Library (74) · Playwright (13) · Storybook
Scale:    41,000 lines · 180 source files · 70 mocked API endpoints
```

---

## Try it

> **Live demo:** _not yet deployed_ — see [Deploying](#deploying).

Every side of the marketplace is reachable in one click from the **Demo** button in
the bottom-left corner, which signs you in through the real login form. Or sign in
manually:

| Role | Email | Password | Lands on |
| --- | --- | --- | --- |
| Buyer | `guest@example.com` | `password123` | Storefront, cart, orders |
| Seller | `seller@rabbitstore.com` | `seller123` | Bole Tech Hub dashboard |
| Admin | `admin@rabbitstore.com` | `admin123` | Moderation, monetization, payouts |

---

## The problem this models

Jiji and Amazon are different businesses, and most marketplace clones feel
incoherent because they never pick one.

| | Jiji Ethiopia | Amazon | This build |
| --- | --- | --- | --- |
| Transaction | Off-platform; buyer contacts seller | On-platform cart → checkout | **Both, chosen per listing** |
| Seller revenue | Paid promotion, seller packages | Commission on GMV | **Commission + promotion** |
| Price | Negotiable | Fixed | **Either, by listing type** |

The resolution is a single discriminator. Every listing carries a
`fulfillmentType`, and the detail page, search card, and seller wizard all morph
around it:

- **`buy_now`** — variants, SKU-level stock, Add to Cart, managed checkout.
- **`contact_seller`** — condition, location, negotiable price. Chat, Make an Offer,
  Reveal Phone. No cart.
- **`booking`** — hourly / fixed / quote pricing, service area, availability.

**The join:** an offer accepted in chat produces a *Pay Agreed Price* button that
drops the buyer into the managed checkout. That one handoff is what stops the two
business models reading as two separate websites.

See [ADR 0001](docs/adr/0001-listing-fulfillment-discriminator.md).

---

## Architecture

```mermaid
flowchart TD
    subgraph UI["UI layer"]
        Pages["Pages · 28"]
        Comps["Components · 52"]
        Stories["Storybook · 9 stories"]
    end

    subgraph State["State layer"]
        Query["TanStack Query<br/>server state"]
        Ctx["Contexts<br/>cart · wishlist · marketplace"]
    end

    subgraph Domain["Domain layer — pure, unit-tested"]
        Schema["attributeRegistry<br/>+ taxonomy"]
        Money["cartHelpers<br/>checkoutHelpers<br/>monetization"]
        Listing["listingHelpers"]
    end

    subgraph Boundary["API boundary"]
        MSW["MSW handlers · 70 endpoints"]
        Real["Real backend<br/>(VITE_API_BASE_URL)"]
    end

    Pages --> Query
    Pages --> Ctx
    Comps --> Domain
    Query --> Boundary
    Ctx --> Domain
    Domain --> Schema
    MSW -. "swap via env var" .-> Real

    style Domain fill:#f3e4d5,stroke:#9a5518
    style Boundary fill:#dbece4,stroke:#1f6b4f
```

Two deliberate boundaries carry most of the weight:

**The domain layer is pure.** Cart maths, checkout totals, commission splits,
boost quoting, and the attribute schema are plain functions with no React and no
network. That is why they can be tested exhaustively — the multi-vendor split
alone has assertions proving sub-order totals reconcile to the parent.

**The API boundary is one folder.** Every network call goes through
`src/api` + `src/mocks`. Swapping MSW for a real server touches nothing above it.
See [ADR 0003](docs/adr/0003-msw-as-the-api-boundary.md).

### Category-driven schemas

A t-shirt has size and colour. A phone has storage and condition. A car has
mileage and transmission. A plumber has an hourly rate and a service radius.
There is no single product form that covers these.

`src/data/attributeRegistry.ts` is the single source of truth: each category
declares its fields, types, units, options, and whether each is filterable. One
schema then drives **three** consumers — the seller's listing form, the
category's filter facets, and the detail page's spec table. Adding a category is
a data change, not a code change.

See [ADR 0002](docs/adr/0002-category-attribute-schema-registry.md).

---

## Features

**Buyer** — faceted search with contextual counts, location filtering by Addis
sub-city, ETB/USD switching, quick view, comparison drawer, wishlist, recently
viewed, variant-aware cart, guest checkout, destination tax, order tracking,
returns, verified-purchase reviews.

**Seller** — onboarding with verification states, multi-step listing wizard with
live preview, dashboard with earnings ledger, boost purchasing, public storefront,
buyer chat with structured offers.

**Platform owner** — moderation queue, per-category commission rules, boost
packages, subscription tiers with paywall UX, payout approvals, revenue by stream,
inventory adjustment log, CSV catalog import/export.

**Platform** — Amharic/English with Ethiopic typography and Ethiopian calendar,
PWA manifest with offline draft queueing, per-route SEO with `Product` and
`FAQPage` JSON-LD, GA4 funnel events gated on cookie consent, WCAG-oriented focus
management and `aria-live` announcements.

---

## Running it

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

No backend or environment setup is needed — MSW registers a service worker and
serves the API from seeded data in `localStorage`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test:run` | Vitest — 74 unit/integration tests |
| `npm run test:e2e` | Playwright — 13 E2E tests against the built app |
| `npm run storybook` | Storybook with the a11y addon |

### Quality gates

CI runs all of these on every push and pull request
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

- `tsc --noEmit` — clean
- ESLint — clean
- 74 Vitest tests, including `src/test/roadmapGates.test.ts`, which encodes the
  invariants that matter: schema completeness, multi-vendor reconciliation,
  commission maths, Amharic key parity, and the Ethiopian leap-year cycle
- 13 Playwright tests — buyer funnel, route guards, all three roles
- Production build and Storybook build

---

## Project structure

```
frontend/src
├── api/           Typed client + request/response contracts
├── mocks/         MSW handlers — 70 endpoints, the stand-in backend
├── data/          Seed catalog, taxonomy, attribute registry, monetization rules
├── types/         Listing, seller, monetization, chat domain types
├── utils/         Pure domain logic (cart, checkout, listings, admin, dates)
├── hooks/queries/ TanStack Query hooks, one module per resource
├── context/       Client-owned state (cart, wishlist, marketplace prefs)
├── components/    UI, grouped by domain
├── pages/         Routes, including seller/ and admin/ areas
├── i18n/          English + Amharic strings, RTL-ready
├── stories/       Storybook
└── test/          Vitest suites
```

---

## What is mocked, and what happens next

The frontend is complete; the backend is the remaining work. Concretely:

- `src/mocks/handlers/*` implements 70 REST endpoints with realistic validation,
  status codes, and persistence. Replace with a real server.
- `src/main.tsx` starts MSW **only when `VITE_API_BASE_URL` is unset**. Set that
  variable and the app talks to the real API instead — no component changes.
- Role checks (`AdminRoute`, `ProtectedRoute`) are **UI affordances only**.
  Client-side `role === "admin"` is not security; every check must be re-done
  server-side.
- Payments are simulated. Telebirr, CBE Birr, and Chapa appear as options but
  settle nothing.

## Deploying

The build is a static bundle, so any static host works:

```bash
cd frontend && npm run build   # outputs frontend/dist
```

MSW's service worker (`public/mockServiceWorker.js`) ships with the bundle, which
is what makes the hosted demo fully interactive without a server.

---

## Decision records

| # | Decision |
| --- | --- |
| [0001](docs/adr/0001-listing-fulfillment-discriminator.md) | One listing type with a `fulfillmentType` discriminator |
| [0002](docs/adr/0002-category-attribute-schema-registry.md) | Category attribute schemas as a data registry |
| [0003](docs/adr/0003-msw-as-the-api-boundary.md) | MSW as the API boundary, not just a test tool |
| [0004](docs/adr/0004-tanstack-query-for-server-state.md) | TanStack Query for server state, contexts for client state |
| [0005](docs/adr/0005-promoted-listings-outside-organic-ranking.md) | Promoted listings kept out of organic ranking |

## Status

Phases 1–5 of the [build roadmap](docs/ROADMAP.md) are complete and verified.
Outstanding: Lighthouse budgets in CI, `axe` automation, a real caching service
worker (the manifest and an offline draft queue exist; HTTP caching does not),
full i18n coverage of page copy (the architecture is in place; 29 of 32 keys are
wired), and finishing the `.jsx` → `.tsx` migration so JSX files are type-checked
too.
