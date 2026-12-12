/**
 * Trade Wave's server side, for this store.
 *
 * WHY THIS FILE EXISTS AT ALL. A Trade Wave secret key authorises creating
 * payments, refunding them and reading every transaction on the account. It
 * must never reach a browser, so the two calls that need it cannot be made
 * from React:
 *
 *   POST /v1/transaction/initialize   creates the payment
 *   GET  /v1/transaction/verify/:ref  confirms it before you fulfil
 *
 * This runs them inside Vite's dev server instead, which is enough to develop
 * and demo against. IT IS NOT A PRODUCTION BACKEND: `vite dev` is not, and the
 * three routes below are exactly what you lift into your real server when you
 * have one. Nothing else about the store changes when you do.
 *
 * Configure it in `frontend/.env.local` (git-ignored):
 *
 *   TRADEWAVE_SECRET_KEY=TWSECK_TEST-...
 *   TRADEWAVE_API=http://127.0.0.1:8080     # optional
 *
 * The key is read from the server environment, NOT through `VITE_`: anything
 * prefixed VITE_ is compiled into the browser bundle, which is the mistake
 * this file is here to avoid.
 */

import { loadEnv } from "vite";

const DEFAULT_API = "http://127.0.0.1:8080";

/** Read a JSON body off a Node request. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      // A checkout body is small; anything large is not one.
      if (raw.length > 64_000) reject(new Error("body too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("body is not JSON"));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(payload));
}

/** Call Trade Wave's gateway with the secret key. */
async function gateway(path, { method = "GET", body, secret, api }) {
  const res = await fetch(`${api}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secret}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed };
}

/**
 * The store charges in ETB, because that is what the rails take.
 *
 * Only the card method accepts USD and no card rail exists yet, so a payment
 * created in USD would offer the payer nothing they can actually pay with.
 * The cart is priced in USD, so the amount is converted here using TRADE
 * WAVE'S OWN PUBLISHED RATE from GET /v1/rates -- not a rate invented by this
 * store.
 *
 * That rate is currently a documented placeholder (the gateway labels it
 * "placeholder: INPUT NEEDED #16, not a quote"), and this returns the label
 * with it so the UI can say so rather than implying a real quote.
 */
async function usdToEtb(amountUsd, { secret, api }) {
  const { status, body } = await gateway("/v1/rates", { secret, api });
  if (status !== 200) {
    throw new Error(`cannot read the USD/ETB rate (HTTP ${status})`);
  }
  const pairs = body?.data?.pairs ?? [];
  const usdEtb = pairs.find((p) => p.pair === "USD/ETB");
  if (!usdEtb?.rate) throw new Error("no USD/ETB rate was published");

  // Integer santim, then back to a 2dp string: the gateway takes a decimal
  // string and rounding the birr figure in floating point is how a cent goes
  // missing.
  const santim = Math.round(Number(amountUsd) * Number(usdEtb.rate) * 100);
  return {
    amountEtb: (santim / 100).toFixed(2),
    rate: usdEtb.rate,
    rateSource: body?.data?.source ?? null,
  };
}

export function tradeWave() {
  return {
    name: "trade-wave-gateway",
    configureServer(server) {
      // loadEnv WITH AN EMPTY PREFIX, which is the whole point. Vite only
      // exposes VITE_-prefixed variables, and only to the browser -- so
      // process.env never sees TRADEWAVE_SECRET_KEY from .env.local, and
      // naming it VITE_TRADEWAVE_SECRET_KEY would compile a key that can
      // refund payments into the client bundle. The empty prefix reads every
      // variable, here on the server, where it stays.
      // loadEnv reads the .env files AND the real environment when the prefix
      // is empty, so there is nothing left for a process.env fallback to add.
      const env = loadEnv(server.config.mode, server.config.envDir || server.config.root, "");
      const api = env.TRADEWAVE_API || DEFAULT_API;
      const secret = env.TRADEWAVE_SECRET_KEY;

      if (!secret) {
        server.config.logger.warn(
          "\n[trade wave] TRADEWAVE_SECRET_KEY is not set, so the Trade Wave " +
            "payment option will report itself unconfigured.\n" +
            "             Put it in frontend/.env.local -- see " +
            "frontend/tradewave.server.js.\n",
        );
      }

      // Is the gateway usable? The button asks this so it can explain itself
      // instead of failing when somebody presses it.
      server.middlewares.use("/api/tradewave/status", (req, res) => {
        send(res, 200, { configured: Boolean(secret), api });
      });

      // The published rate, so the cart can show what the payer will be charged.
      server.middlewares.use("/api/tradewave/rate", async (req, res) => {
        if (!secret) return send(res, 503, { error: "Trade Wave is not configured." });
        try {
          const rate = await usdToEtb(1, { secret, api });
          send(res, 200, { rate: rate.rate, source: rate.rateSource });
        } catch (err) {
          send(res, 502, { error: String(err.message || err) });
        }
      });

      // Create a payment and hand back the checkout URL to redirect to.
      server.middlewares.use("/api/tradewave/create", async (req, res) => {
        if (req.method !== "POST") return send(res, 405, { error: "POST only" });
        if (!secret) return send(res, 503, { error: "Trade Wave is not configured." });

        let input;
        try {
          input = await readBody(req);
        } catch (err) {
          return send(res, 400, { error: String(err.message || err) });
        }

        const { orderId, amountUsd, firstName, lastName, email, phone, returnTo } = input;
        if (!orderId || !amountUsd) {
          return send(res, 400, { error: "orderId and amountUsd are required" });
        }

        try {
          const converted = await usdToEtb(amountUsd, { secret, api });

          // tx_ref IS THE ORDER ID, which is what makes this safe to retry.
          // Trade Wave refuses a second payment for a tx_ref it has already
          // seen, so a double-submitted checkout cannot charge twice.
          const { status, body } = await gateway("/v1/transaction/initialize", {
            method: "POST",
            secret,
            api,
            body: {
              tx_ref: orderId,
              amount: converted.amountEtb,
              currency: "ETB",
              first_name: firstName || "Customer",
              last_name: lastName || undefined,
              email: email || undefined,
              phone_number: phone || undefined,
              return_url: returnTo || undefined,
            },
          });

          if (status !== 200) {
            return send(res, status, {
              error: body?.message || body?.error || `Trade Wave answered ${status}`,
              detail: body,
            });
          }

          send(res, 200, {
            checkoutUrl: body?.data?.checkout_url,
            txRef: orderId,
            amountEtb: converted.amountEtb,
            rate: converted.rate,
            rateSource: converted.rateSource,
          });
        } catch (err) {
          send(res, 502, { error: String(err.message || err) });
        }
      });

      // Charge a wallet rail WITHOUT leaving the page.
      //
      // The cart redirects to Trade Wave's hosted checkout, which is right for
      // a shopper. A subscription fee is taken inside a modal, where sending
      // the seller away and bringing them back is worse than asking for their
      // phone number -- so this does what the hosted page would have done:
      // creates the payment, then triggers the charge on the rail directly.
      //
      // Only rails marked direct_charge can be taken this way; telebirr is one.
      // The payer approves on their handset exactly as they would have.
      server.middlewares.use("/api/tradewave/charge", async (req, res) => {
        if (req.method !== "POST") return send(res, 405, { error: "POST only" });
        if (!secret) return send(res, 503, { error: "Trade Wave is not configured." });

        let input;
        try {
          input = await readBody(req);
        } catch (err) {
          return send(res, 400, { error: String(err.message || err) });
        }

        const { orderId, amountUsd, phone, firstName, email, method } = input;
        if (!orderId || !amountUsd || !phone) {
          return send(res, 400, { error: "orderId, amountUsd and phone are required" });
        }

        try {
          const converted = await usdToEtb(amountUsd, { secret, api });

          const created = await gateway("/v1/transaction/initialize", {
            method: "POST",
            secret,
            api,
            body: {
              tx_ref: orderId,
              amount: converted.amountEtb,
              currency: "ETB",
              first_name: firstName || "Seller",
              email: email || undefined,
              phone_number: phone,
            },
          });
          if (created.status !== 200) {
            return send(res, created.status, {
              error: created.body?.message || `Trade Wave answered ${created.status}`,
            });
          }

          // The checkout token and the checkout service's own address both
          // come out of the URL Trade Wave just handed back, so neither is
          // configured twice.
          const checkoutUrl = created.body?.data?.checkout_url;
          if (!checkoutUrl) return send(res, 502, { error: "No checkout link was returned" });
          const parsed = new URL(checkoutUrl);
          const token = parsed.pathname.split("/").filter(Boolean).pop();
          const checkoutBase = `${parsed.protocol}//${parsed.host}`;

          const payRes = await fetch(
            `${checkoutBase}/api/checkout/payment/${encodeURIComponent(token)}/pay`,
            {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ method: method || "telebirr", phone_number: phone }),
            },
          );
          const payText = await payRes.text();
          let payBody;
          try {
            payBody = payText ? JSON.parse(payText) : null;
          } catch {
            payBody = { raw: payText };
          }

          if (!payRes.ok) {
            return send(res, payRes.status, {
              error: payBody?.message || `The rail refused the charge (${payRes.status})`,
              detail: payBody,
            });
          }

          send(res, 200, {
            txRef: orderId,
            amountEtb: converted.amountEtb,
            rate: converted.rate,
            // `wait` means the payer is approving on their handset; the store
            // then polls verify until the rail answers.
            action: payBody?.data?.action ?? null,
            message: payBody?.message ?? null,
          });
        } catch (err) {
          send(res, 502, { error: String(err.message || err) });
        }
      });

      // Confirm a payment. THE STORE MUST CALL THIS BEFORE IT FULFILS: coming
      // back from the checkout page proves the payer returned, not that they
      // paid.
      server.middlewares.use("/api/tradewave/verify", async (req, res) => {
        if (!secret) return send(res, 503, { error: "Trade Wave is not configured." });

        const url = new URL(req.url, "http://localhost");
        const txRef = url.searchParams.get("tx_ref");
        if (!txRef) return send(res, 400, { error: "tx_ref is required" });

        try {
          const { status, body } = await gateway(
            `/v1/transaction/verify/${encodeURIComponent(txRef)}`,
            { secret, api },
          );

          if (status !== 200) {
            // VERIFY ONLY EVER ANSWERS FOR A PAID PAYMENT. A declined one gets
            // the same 404 and the same "Payment not paid yet" as one the payer
            // has not finished, so verify alone cannot tell a store whether to
            // keep waiting or to give up -- and a shopper who was declined
            // would sit on a spinner until it timed out.
            //
            // The outcome is in the event history instead, which answers 200
            // for any payment and carries a `failed` entry once the rail has
            // refused. So: verify for the success, events for everything else.
            const events = await gateway(
              `/v1/transaction/events/${encodeURIComponent(txRef)}`,
              { secret, api },
            );
            const entries = Array.isArray(events.body?.data) ? events.body.data : [];
            const terminal = entries.find((e) =>
              ["failed", "cancelled", "expired", "reversed"].includes(e?.type),
            );

            return send(res, 200, {
              paid: false,
              pending: !terminal,
              status: terminal ? terminal.type : null,
              message: terminal?.message || body?.message || null,
            });
          }
          const data = body?.data || {};
          send(res, 200, {
            paid: data.status === "success",
            pending: data.status === "pending",
            status: data.status || null,
            amount: data.amount ?? null,
            currency: data.currency ?? null,
            charge: data.charge ?? null,
            method: data.method ?? null,
            reference: data.reference ?? null,
            txRef: data.tx_ref ?? txRef,
          });
        } catch (err) {
          send(res, 502, { error: String(err.message || err) });
        }
      });
    },
  };
}

export default tradeWave;
