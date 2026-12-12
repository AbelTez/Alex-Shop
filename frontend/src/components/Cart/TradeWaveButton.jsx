import { useEffect, useState } from "react";
import {
  createTradeWavePayment,
  tradeWaveRate,
  tradeWaveStatus,
} from "../../lib/tradewave";

/**
 * Pay with Trade Wave.
 *
 * Same shape as PaypalButton so Checkout treats them alike: give it an amount
 * and it either sends the shopper to Trade Wave's hosted checkout or explains
 * why it cannot.
 *
 * THE SHOPPER LEAVES THE SITE. Trade Wave hosts the page that collects the
 * payment, so this redirects and the shopper comes back to
 * /checkout?tw_ref=<order id>, where Checkout confirms the payment and
 * finishes the order.
 */
export default function TradeWaveButton({
  amountUsd,
  orderId,
  customer,
  onError,
  onRedirecting,
}) {
  const [ready, setReady] = useState(null);
  const [rate, setRate] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    tradeWaveStatus().then((status) => {
      if (cancelled) return;
      setReady(Boolean(status.configured));
      if (!status.configured) return;
      tradeWaveRate()
        .then((r) => !cancelled && setRate(r))
        .catch(() => undefined);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (ready === null) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-600">
        Checking Trade Wave…
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs text-amber-800">
        Trade Wave is not configured. Put your test secret key in{" "}
        <span className="font-mono">frontend/.env.local</span> as{" "}
        <span className="font-mono">TRADEWAVE_SECRET_KEY</span> and restart{" "}
        <span className="font-mono">npm run dev</span>.
      </div>
    );
  }

  const etb =
    rate?.rate && amountUsd
      ? (Math.round(Number(amountUsd) * Number(rate.rate) * 100) / 100).toLocaleString(
          "en-US",
          { minimumFractionDigits: 2, maximumFractionDigits: 2 },
        )
      : null;

  async function start() {
    setBusy(true);
    try {
      const payment = await createTradeWavePayment({ orderId, amountUsd, customer });
      if (!payment.checkoutUrl) throw new Error("Trade Wave returned no checkout link");
      onRedirecting?.(payment);
      window.location.assign(payment.checkoutUrl);
    } catch (err) {
      setBusy(false);
      onError?.(err);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Opening Trade Wave…" : "Pay with Trade Wave"}
      </button>

      {etb && (
        <p className="text-left text-xs text-slate-600">
          You'll be charged <span className="font-semibold">ETB {etb}</span> —
          Trade Wave settles in birr, and only the card rail takes USD.
          {rate?.source?.includes("placeholder") && (
            <>
              {" "}
              The USD/ETB rate is Trade Wave's published figure and is currently
              a placeholder, not a market quote.
            </>
          )}
        </p>
      )}

      <p className="text-left text-xs text-slate-500">
        You'll finish on Trade Wave's secure page and come straight back. In test
        mode, a payer phone ending <span className="font-mono">0000</span> succeeds
        and <span className="font-mono">1111</span> is declined.
      </p>
    </div>
  );
}
