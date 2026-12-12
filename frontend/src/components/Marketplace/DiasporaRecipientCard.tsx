import { HiOutlineGlobeAlt, HiOutlineMapPin, HiOutlinePhone } from "react-icons/hi2";
import type { DiasporaRecipientDetails } from "../../utils/checkoutHelpers.ts";

interface DiasporaRecipientCardProps {
  diasporaOrder?: DiasporaRecipientDetails | null;
  settlementCurrency?: "USD" | "ETB";
}

/**
 * Shared Diaspora Family Recipient card rendered on buyer OrderConfirmationPage
 * and OrderDetailsPage so Ethiopian destination and USD settlement appear consistently.
 */
export default function DiasporaRecipientCard({
  diasporaOrder,
  settlementCurrency = "USD",
}: DiasporaRecipientCardProps) {
  if (!diasporaOrder?.enabled) return null;

  const destination = diasporaOrder.recipientSubCity
    ? `${diasporaOrder.recipientSubCity}, ${diasporaOrder.recipientCity}, Ethiopia`
    : `${diasporaOrder.recipientCity}, Ethiopia`;

  return (
    <div className="my-5 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-indigo-950">
          <HiOutlineGlobeAlt className="h-4 w-4" aria-hidden="true" />
          Diaspora Buy-for-Family · Local Ethiopia Handoff
        </p>
        <span className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigo-900">
          Settled in {diasporaOrder.settlementCurrency || settlementCurrency} ($)
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-indigo-100 bg-white p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Ethiopian Recipient
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {diasporaOrder.recipientName}{" "}
            {diasporaOrder.recipientRelationship && (
              <span className="ml-1 rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-900">
                {diasporaOrder.recipientRelationship}
              </span>
            )}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 font-mono font-semibold text-slate-800">
            <HiOutlinePhone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            {diasporaOrder.recipientPhone}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-slate-700">
            <HiOutlineMapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{destination}</span>
          </p>
          {diasporaOrder.recipientLandmark && (
            <p className="mt-0.5 text-slate-600">{diasporaOrder.recipientLandmark}</p>
          )}
        </div>

        <div className="rounded-xl border border-indigo-100 bg-white p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Overseas USD Payer
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {diasporaOrder.payerName || "Verified Diaspora Buyer"}
          </p>
          <p className="mt-0.5 text-slate-600">
            Origin: {diasporaOrder.payerCountry || "International"}
          </p>
          {diasporaOrder.familyNote && (
            <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
              Note: {diasporaOrder.familyNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
