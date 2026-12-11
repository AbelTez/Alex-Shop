import type { CurrencyCode } from "../types/listing.ts";

/** Reference marketplace rate used to convert USD-denominated catalog entries to ETB. */
export const USD_TO_ETB_RATE = 132;

export const CURRENCY_META: Record<
  CurrencyCode,
  { code: CurrencyCode; label: string; symbol: string; locale: string }
> = {
  USD: { code: "USD", label: "USD ($)", symbol: "$", locale: "en-US" },
  ETB: { code: "ETB", label: "ETB (Br)", symbol: "ETB", locale: "en-ET" },
};

const FORMATTERS: Record<CurrencyCode, Intl.NumberFormat> = {
  USD: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  ETB: new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }),
};

/** Converts an amount from `sourceCurrency` into `targetCurrency`. */
export function convertCurrencyAmount(
  amount: number,
  targetCurrency: CurrencyCode,
  sourceCurrency: CurrencyCode = "USD",
): number {
  const safe = Number(amount);
  if (!Number.isFinite(safe)) return 0;
  if (sourceCurrency === targetCurrency) return safe;
  if (sourceCurrency === "USD" && targetCurrency === "ETB") {
    return Math.round(safe * USD_TO_ETB_RATE);
  }
  return Number((safe / USD_TO_ETB_RATE).toFixed(2));
}

/** Formats a price cleanly using `Intl.NumberFormat` in USD or ETB. */
export function formatMoney(
  amount: number,
  targetCurrency: CurrencyCode = "USD",
  sourceCurrency: CurrencyCode = "USD",
): string {
  const converted = convertCurrencyAmount(amount, targetCurrency, sourceCurrency);
  return FORMATTERS[targetCurrency].format(converted);
}
