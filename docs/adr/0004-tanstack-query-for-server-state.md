# 0004 — TanStack Query for server state, contexts for client state

**Status:** Accepted · **Date:** 2026-12-12

## Context

The original store put everything in React contexts. `ProductContext` alone
hand-rolled an `AbortController`, an `isMounted` guard, a `localStorage` write
effect, a cross-tab `storage` listener, and a same-tab `CustomEvent` listener to
keep itself fresh — roughly 160 lines, most of it cache plumbing rather than
product logic.

That was sustainable for one catalog. It would not survive a marketplace with
listings, sellers, orders, chat threads, moderation queues, monetization records,
and payouts, each needing fetching, refetching, and invalidation after mutations.

But not all state is server state. A cart, a wishlist, and a language preference
belong to the visitor's browser, not to any server, and treating them as remote
data is wrong in the other direction.

## Decision

Split the two explicitly.

**Server state → TanStack Query.** One hook module per resource under
`src/hooks/queries/`. Caching, deduplication, background refetching, loading and
error states, and mutation invalidation come from the library. `src/lib/queryClient.ts`
owns the client and the cross-tab sync listeners, in one place rather than
repeated per context.

**Client-owned state → React context.** Cart, wishlist, recently-viewed, and
marketplace preferences (locale, currency, location, data-saver) stay in
contexts persisting to `localStorage`. These are deliberately *not* queries:
there is no server to be stale against.

The dividing question is "if the backend vanished, would this data still be
correct?" Yes → context. No → query.

## Consequences

**Good.** Deleted a large amount of bespoke cache code. Invalidation after a
mutation is one `invalidateQueries` call instead of a manual refetch chain.

**Good.** The split survives the backend swap unchanged. Queries point at a real
API; contexts keep working exactly as they do now, because they never talked to a
server.

**Good.** Loading and error states became consistent across pages, because they
come from the same hook shape rather than from per-context booleans.

**Costs.** Two state systems to learn, and the boundary needs judgement. Cart
items illustrate the awkward middle: the cart is client-owned, but item price and
stock are server truth, so `CartContext` hydrates its lines against the live
catalog and marks vanished or sold-out items `isUnavailable` rather than trusting
what it stored.

**Costs.** Query keys are strings assembled by hand; a typo yields a silent cache
miss rather than an error. Centralising key factories per resource module limits
but does not eliminate this.
