# 0005 — Promoted listings kept out of organic ranking

**Status:** Accepted · **Date:** 2026-12-12

## Context

Paid promotion is the platform's main revenue stream in the Jiji model: a seller
buys a Top Ad, VIP Spotlight, or Urgent badge and their listing gets better
placement.

The natural implementation is to weight boosted listings higher in the same sort
that produces the results page. That is also what breaks the search experience.

The filter sidebar shows a count beside every option — `Black (10)`,
`XL (7)` — computed with disjunctive faceting, meaning each dimension's counts are
calculated with that dimension excluded from the active filter set. The guarantee
is that **the number on the badge equals the number of results you get if you
click it**. There are 335 assertions in the suite verifying exactly this across
ten different filter contexts.

Injecting promoted listings into the sorted result set breaks that guarantee
immediately. The page shows more items than `total` claims, pagination arithmetic
stops matching what is rendered, and a listing can appear on page 1 and page 2.

## Decision

Promoted placements are a **separate, positionally-injected list**. The listings
endpoint returns:

```ts
{
  items,           // organic page — filtered, sorted, paginated
  promotedItems,   // up to 3, boost-tier ordered, same filters applied
  total,           // organic count only
  totalPages,      // derived from organic count only
  facets,          // computed from the unfiltered base set
}
```

`total`, `totalPages`, and `facets` are all derived from the organic set, so the
facet guarantee is untouched. The UI renders `promotedItems` in a labelled
"Promoted" section above the grid, and the organic grid filters out any id already
shown in that rail so nothing appears twice on one screen.

Promoted items still respect the active filters — a sponsored car does not appear
when the shopper is browsing plumbing services.

## Consequences

**Good.** The facet count invariant holds with paid placement live, which is the
whole point. Pagination stays honest.

**Good.** Disclosure is structural rather than cosmetic. Sponsored results sit in
their own bordered region with an explicit *Promoted* pill and a line stating that
organic counts and sort below are exact. Separating the lists made the honest
presentation the easy one.

**Good.** Revenue and relevance can be tuned independently. Changing boost tier
weighting cannot degrade organic search quality, because they are different code
paths.

**Costs.** Boosted sellers get a fixed three slots rather than diffuse lift
throughout the results, which is less lucrative than blended ranking. That is a
deliberate trade: a search page whose numbers lie is a worse product than one with
a smaller ad inventory.

**Costs.** Two lists mean the client must dedupe, and forgetting to do so is
invisible until someone notices a repeated card — which is precisely what happened
before the dedupe was added, and why the comment explaining it sits inline in
`Collection.jsx`.
