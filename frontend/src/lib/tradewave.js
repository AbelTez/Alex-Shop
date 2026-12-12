/**
 * Trade Wave, from the browser's side.
 *
 * Every call here goes to this store's own server (see
 * frontend/tradewave.server.js), never to Trade Wave directly: the secret key
 * that creates and verifies payments cannot be in a browser bundle.
 */

/** Where a finished payment comes back to, carrying its order id. */
export const returnUrlFor = (orderId) =>
  `${window.location.origin}/checkout?tw_ref=${encodeURIComponent(orderId)}`;

/** The query parameter the return URL carries, read on the way back. */
export const TRADE_WAVE_PARAM = "tw_ref";

async function json(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { error: text.slice(0, 200) };
  }
}

/** Is the gateway configured on the server? */
export async function tradeWaveStatus() {
  try {
    const res = await fetch("/api/tradewave/status");
    return await json(res);
  } catch {
    return { configured: false };
  }
}

/** The published USD/ETB rate, so the cart can show what will be charged. */
export async function tradeWaveRate() {
  const res = await fetch("/api/tradewave/rate");
  const body = await json(res);
  if (!res.ok) throw new Error(body.error || "Could not read the rate");
  return body;
}

/**
 * Start a payment. Returns where to send the shopper.
 *
 * `orderId` becomes the payment's tx_ref, which is also its idempotency key:
 * sending the same order twice is refused by Trade Wave rather than charged
 * twice, so a double-clicked checkout cannot double-charge.
 */
export async function createTradeWavePayment({ orderId, amountUsd, customer }) {
  const res = await fetch("/api/tradewave/create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      orderId,
      amountUsd,
      firstName: customer?.firstName,
      lastName: customer?.lastName,
      email: customer?.email,
      phone: customer?.phone,
      returnTo: returnUrlFor(orderId),
    }),
  });
  const body = await json(res);
  if (!res.ok) throw new Error(body.error || "Trade Wave could not start the payment");
  return body;
}

/**
 * Confirm a payment before fulfilling.
 *
 * Coming back from the checkout page proves the shopper returned, not that
 * they paid. This is the call that proves it.
 */
export async function verifyTradeWavePayment(txRef) {
  const res = await fetch(`/api/tradewave/verify?tx_ref=${encodeURIComponent(txRef)}`);
  const body = await json(res);
  if (!res.ok) throw new Error(body.error || "Trade Wave could not confirm the payment");
  return body;
}

/**
 * Wait for a payment to settle.
 *
 * A rail's callback lands in about three seconds, but if the worker has not
 * applied it the poller sweeps every thirty, so a payment can read `pending`
 * for half a minute. That is normal and not a failure -- Trade Wave refuses to
 * call anything successful on a callback alone, and confirms with the provider
 * first.
 *
 * Ninety seconds, not thirty: the sweep is every thirty and a cold worker can
 * take two of them, and reporting "not confirmed" for a payment that did go
 * through is the worse mistake. A DECLINE does not wait that long -- the rail
 * refuses in milliseconds and the event history says so immediately.
 */
export async function awaitTradeWavePayment(txRef, { timeoutMs = 90_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await verifyTradeWavePayment(txRef);
    if (last.paid || last.status === "failed") return last;
    await new Promise((resolve) => setTimeout(resolve, 2_500));
  }
  return { ...(last || {}), timedOut: true };
}

/**
 * Charge a wallet rail without leaving the page.
 *
 * For a fee taken inside a modal, where redirecting away and back is worse
 * than asking for a phone number. The seller approves on their handset; poll
 * with `awaitTradeWavePayment` afterwards.
 */
/**
 * @param {{orderId: string, amountUsd: number, phone: string,
 *          customer?: {firstName?: string, email?: string}, method?: string}} input
 */
export async function chargeTradeWave({
  orderId,
  amountUsd,
  phone,
  customer,
  // telebirr is the rail the simulator drives by phone suffix, and the
  // only one every test account has.
  method = "telebirr",
}) {
  const res = await fetch("/api/tradewave/charge", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      orderId,
      amountUsd,
      phone,
      method,
      firstName: customer?.firstName,
      email: customer?.email,
    }),
  });
  const body = await json(res);
  if (!res.ok) throw new Error(body.error || "Trade Wave could not take the payment");
  return body;
}
