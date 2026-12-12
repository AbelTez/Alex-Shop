# Trade Wave in this store

Trade Wave is the payment gateway; this document is only about how this store
talks to it. Nothing in Trade Wave was changed to make this work.

## Run it

1. **Trade Wave** (separate project):
   ```sh
   cd ~/Desktop/e-receipt/adikapay/tradewave
   REDIS_PORT=6381 POSTGRES_PORT=5434 make up
   ```
2. **Your merchant key** — in the Trade Wave dashboard
   (<http://localhost:5173>, sign in as `admin` / `wave1234`): **Developers →
   API keys → Generate**, then put the test secret in `frontend/.env.local`:
   ```
   TRADEWAVE_SECRET_KEY=TWSECK_TEST-...
   ```
   That file is git-ignored. The key is read **server-side only** — see below.
3. **This store**: `npm run dev`.

## Where the money flows

**One-time purchases** — Checkout → payment method **Trade Wave**:

1. The store asks its own server to create the payment; the server calls
   `POST /v1/transaction/initialize` and gets a checkout link.
2. The shopper is redirected to Trade Wave's page and pays.
3. They come back to `/checkout?tw_ref=<order id>`, and the store **confirms
   the payment before placing the order**.

**The Merchant Pro fee** — Seller dashboard → upgrade modal → *Take the fee
through Trade Wave*. No redirect: the seller's telebirr wallet is charged
directly and they approve on their handset. **The fee is taken before the plan
changes**, so a declined payment leaves the plan alone.

## The four rules this integration follows

1. **The secret key never reaches the browser.** It can create payments, refund
   them and read every transaction, so the two calls that need it run in
   `tradewave.server.js` inside Vite's dev server. It is read with Vite's
   `loadEnv` and an empty prefix, *not* as `VITE_...`, because anything
   `VITE_`-prefixed is compiled into the client bundle.
2. **Your order id is the idempotency key.** It goes out as `tx_ref`, and Trade
   Wave refuses a second payment for an id it has seen — so a double-submitted
   checkout cannot charge twice. Verified: the second attempt answers
   *"Transaction reference has been used before"*.
3. **Returning is not paying.** The store always confirms with Trade Wave
   before it fulfils. A shopper can hit the back button; only the gateway knows
   whether money moved.
4. **Charging is in birr.** Only the card rail accepts USD and no card rail
   exists yet, so a USD payment would offer the shopper nothing payable. The
   cart's USD total is converted with **Trade Wave's own published rate**
   (`GET /v1/rates`), never a rate invented here. That rate is currently a
   documented placeholder, and the checkout says so.

## One thing worth knowing about confirming

`GET /v1/transaction/verify/:ref` only ever answers for a **paid** payment — a
*declined* one returns the same `404 "Payment not paid yet"` as one still in
progress. So verify alone cannot tell "declined" from "still waiting", and a
declined shopper would sit on a spinner until it timed out.

The outcome is in `GET /v1/transaction/events/:ref`, which answers for any
payment and carries a `failed` entry once the rail refuses. So this store uses
**verify for the success and the event history for everything else** — a
decline is now detected in about two seconds.

## Timing

A success is usually confirmed in 30–60 seconds: the rail calls back in about
three, but if the worker has not applied it, Trade Wave's poller sweeps every
thirty. That is normal — it refuses to call anything successful on a callback
alone and confirms with the provider first. The store waits up to 90 seconds
before saying it cannot confirm. A **decline** is immediate.

## Test numbers

The simulator picks the outcome from the last four digits of the payer's phone:

| Ends | What happens |
| --- | --- |
| `0000` | succeeds |
| `1111` | declined |
| `2222` | goes quiet, then settles via the poller |

## Going to production

Move the four handlers in `tradewave.server.js` to your real backend and point
the store's `/api/tradewave/*` calls at it. Nothing else changes. Then:

- verify the webhook signature over the raw body, and still call verify before
  fulfilling;
- use a live secret key, which needs a verified merchant.

## Files

| File | What it is |
| --- | --- |
| `tradewave.server.js` | the server side: create, charge, verify, rate. Holds the key |
| `src/lib/tradewave.js` | the browser client; talks only to this store's server |
| `src/components/Cart/TradeWaveButton.jsx` | the cart's pay button |
| `src/components/Cart/Checkout.jsx` | the method option, and confirming on return |
| `src/components/Seller/SellerUpgradeModal.tsx` | the Pro fee, charged in place |
| `vite.config.js` | registers the server plugin |
