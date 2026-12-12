# 0003 — MSW as the API boundary, not just a test tool

**Status:** Accepted · **Date:** 2026-12-12

## Context

This is a frontend project with no backend. It still needs to demonstrate the
full three-sided marketplace: stock decrementing on order, commission accruing to
the platform, listings moving through moderation, offers being accepted.

The earlier approach was a hand-rolled mock layer — modules that read and wrote
`localStorage` behind promise-returning functions with artificial delays. It
worked, but it meant the components were calling bespoke functions rather than
making HTTP requests, so the eventual swap to a real API would touch every
call site. It also could not be reused as test fixtures.

## Decision

[MSW](https://mswjs.io/) intercepts real `fetch` calls at the service-worker
level. `src/mocks/handlers/*` implements 70 REST endpoints with realistic
validation, status codes, and persistence.

The application code makes genuine HTTP requests to `/api/*`. It does not know
MSW exists.

`src/main.tsx` gates activation:

```ts
if (import.meta.env.VITE_API_BASE_URL) return;   // real backend — skip mocking
const { worker } = await import("./mocks/browser.ts");
await worker.start({ onUnhandledFrame: "bypass", quiet: true });
```

So the same bundle runs against mocks or a real server depending on one
environment variable.

## Consequences

**Good.** The deployed demo is a fully interactive static site. Orders really
decrement stock; the admin dashboard really reflects revenue. No hosting cost, no
cold starts, no database.

**Good.** The handlers double as the integration-test backend (`src/mocks/server.ts`
for Node), so Vitest exercises the same request/response contracts the browser
does. The Playwright suite runs against the production build with MSW serving —
meaning E2E covers the real bundle.

**Good.** The backend contract is now written down as executable handlers rather
than described in a document. Whoever builds the server has a reference
implementation.

**Costs.** MSW's browser bundle is roughly 480 kB and ships to production. For a
demo whose entire point is working without a backend, that is the price of
admission, but it is the largest chunk in the build and would be dead weight the
moment a real API exists. It is a separate chunk, so a production deployment with
`VITE_API_BASE_URL` set never fetches it.

**Costs.** Service workers need a secure context and are blocked in some embedded
frames; the `enableMocking()` call swallows registration failures so the app still
boots, degraded, rather than showing a blank page.

**Costs.** Persistence is per-browser `localStorage`. Two visitors to the demo see
independent worlds, and clearing site data resets to seed. That is acceptable —
arguably desirable — for a demo, and wrong for anything real.
