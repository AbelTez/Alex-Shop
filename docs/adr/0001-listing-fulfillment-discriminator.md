# 0001 — One listing type with a `fulfillmentType` discriminator

**Status:** Accepted · **Date:** 2026-12-12

## Context

The project began as a clothing store: one product shape, one way to buy. Expanding
it into a general marketplace meant supporting three genuinely different
transactions:

1. Physical goods with fixed prices, variants, and stock — Amazon's model.
2. Negotiable classifieds where the buyer contacts the seller and settles
   off-platform — Jiji's model, and the dominant one in Ethiopia.
3. Services, which have no inventory but do have availability and a service area.

The obvious options were to model these as three separate entities (`Product`,
`Classified`, `Service`) with three sets of pages, or to find one abstraction.

## Decision

A single `Listing` type carrying a `fulfillmentType` discriminator:
`"buy_now" | "contact_seller" | "booking"`.

Shared concerns — identity, media, category, seller, location, moderation status,
boost state — live on the listing. Flow-specific concerns hang off the
discriminator: `variants` for `buy_now`, `negotiable`/`condition` for
`contact_seller`, `availability`/`pricingModel` for `booking`.

The UI branches on the discriminator rather than on the route. The same
`ProductCard` renders all three with a different call to action; the same detail
page swaps its action block and trust panel.

Crucially, the flows are **joined, not parallel**: an offer accepted in chat
produces a *Pay Agreed Price* action that enters the `buy_now` checkout. A
negotiated classified becomes a managed transaction at the moment of agreement.

## Consequences

**Good.** One catalog, one search index, one facet engine, one cart. Adding a
fourth flow (auctions, rentals) is an additive change. A reviewer can see the
whole model in `src/types/listing.ts`.

**Good.** TypeScript discriminated unions make illegal states unrepresentable —
reading `variants` on a `booking` listing is a compile error rather than a runtime
`undefined`. This is the main reason the TypeScript migration preceded the feature
work.

**Costs.** Every component touching listings must handle three cases, and
`canAddToCart()` exists precisely because "add to cart" is not universal. Helpers
like `getListingPriceRange` carry per-flow branches. We accepted this as cheaper
than three parallel page trees that drift.

**Rejected alternative:** separate entities. It triples the search, facet, and
cart surface, and makes the offer → checkout handoff a cross-entity conversion
rather than a state change on one record.
