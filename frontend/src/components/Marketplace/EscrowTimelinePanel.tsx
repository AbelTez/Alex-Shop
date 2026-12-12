import { useState } from "react";
import {
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineLockClosed,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { toast } from "sonner";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { useOrderMutations } from "../../hooks/queries/useOrdersQueries.ts";
import type { OrderRecord } from "../../api/ordersApi.ts";
import type { EscrowStatus } from "../../types/chat.ts";
import { BuyerHandoffPassCard } from "./HandoffQrCode.tsx";

const ESCROW_STATUS_META: Record<
  EscrowStatus,
  { label: string; badgeClass: string; summary: string }
> = {
  held: {
    label: "Held in Rabbit Escrow",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-900",
    summary:
      "Funds are secured in escrow and will not disburse to the seller until you confirm receipt or open a dispute.",
  },
  released: {
    label: "Released to Seller",
    badgeClass: "border-blue-300 bg-blue-50 text-blue-900",
    summary:
      "Delivery / inspection was confirmed and net escrow funds have settled to the merchant.",
  },
  disputed: {
    label: "Dispute Under Admin Review",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-950",
    summary:
      "Seller disbursement is paused while Rabbit Moderation & Escrow Desk investigates.",
  },
  refunded: {
    label: "Refunded from Escrow",
    badgeClass: "border-red-300 bg-red-50 text-red-900",
    summary:
      "Full escrow funds have been returned to the buyer's payment method.",
  },
};

export interface EscrowTimelinePanelProps {
  order: OrderRecord;
  actorName?: string;
  isAdminView?: boolean;
}

/**
 * Interactive Escrow Hold / Release / Dispute / Refund timeline component
 * backing "Escrow Protected" with concrete stateful controls.
 */
export default function EscrowTimelinePanel({
  order,
  actorName = "Buyer",
  isAdminView = false,
}: EscrowTimelinePanelProps) {
  const { formatPrice } = useMarketplace();
  const { transitionEscrowMutation } = useOrderMutations();
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  if (!order.escrow) return null;

  const { escrow } = order;
  const meta = ESCROW_STATUS_META[escrow.status];

  const handleRelease = async () => {
    try {
      await transitionEscrowMutation.mutateAsync({
        orderId: order._id,
        action: "release",
        actorName: isAdminView ? "Store Admin" : actorName,
      });
      toast.success("Escrow funds released to merchant!");
    } catch (err) {
      toast.error((err as Error).message || "Could not release escrow.");
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeReason.trim()) {
      toast.error("Provide a short reason for your escrow dispute.");
      return;
    }
    try {
      await transitionEscrowMutation.mutateAsync({
        orderId: order._id,
        action: "dispute",
        reason: disputeReason.trim(),
        actorName,
      });
      toast.info("Escrow dispute opened — seller payout paused.");
      setDisputeOpen(false);
      setDisputeReason("");
    } catch (err) {
      toast.error((err as Error).message || "Could not submit dispute.");
    }
  };

  const handleAdminRefund = async () => {
    try {
      await transitionEscrowMutation.mutateAsync({
        orderId: order._id,
        action: "refund",
        reason:
          escrow.disputeReason ||
          "Approved full buyer refund from held escrow funds.",
        actorName: "Store Admin",
      });
      toast.success("Escrow funds refunded to buyer.");
    } catch (err) {
      toast.error((err as Error).message || "Could not refund escrow.");
    }
  };

  return (
    <section
      aria-label="Escrow protection status and timeline"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <HiOutlineShieldCheck className="h-4 w-4 text-emerald-600" />
            Rabbit Escrow Protection
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${meta.badgeClass}`}
            >
              <HiOutlineLockClosed className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            <span className="font-mono text-sm font-black text-slate-900">
              {formatPrice(escrow.heldAmount)}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">{meta.summary}</p>
          {escrow.disputeReason && escrow.status === "disputed" && (
            <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950">
              Dispute reason: {escrow.disputeReason}
            </p>
          )}
          {escrow.handoffVerifiedAt && escrow.status === "released" && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-900">
              Verified via Buyer 6-Digit Handoff PIN
              {escrow.handoffVerifiedBy ? ` (${escrow.handoffVerifiedBy})` : ""}
            </p>
          )}
        </div>

        {/* Stateful Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {(escrow.status === "held" || escrow.status === "disputed") && (
            <button
              type="button"
              disabled={transitionEscrowMutation.isPending}
              onClick={() => void handleRelease()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <HiOutlineCheckCircle className="h-4 w-4" />
              {isAdminView
                ? "Release Escrow to Seller"
                : "Confirm Delivery & Release Escrow"}
            </button>
          )}

          {escrow.status === "held" && !isAdminView && (
            <button
              type="button"
              disabled={transitionEscrowMutation.isPending}
              onClick={() => setDisputeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-amber-900 hover:border-amber-500"
            >
              <HiOutlineExclamationTriangle className="h-4 w-4" />
              Open Dispute
            </button>
          )}

          {isAdminView &&
            (escrow.status === "held" || escrow.status === "disputed") && (
              <button
                type="button"
                disabled={transitionEscrowMutation.isPending}
                onClick={() => void handleAdminRefund()}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-red-700 hover:bg-red-100"
              >
                Refund Buyer from Escrow
              </button>
            )}
        </div>
      </div>

      {/* Buyer Pickup / Handoff Pass (6-digit OTP + SVG QR) */}
      {escrow.status === "held" && escrow.handoffPin && !isAdminView && (
        <BuyerHandoffPassCard
          orderId={order._id}
          handoffPin={escrow.handoffPin}
          handoffToken={escrow.handoffToken}
          diasporaRecipient={
            order.diasporaOrder?.enabled ? order.diasporaOrder : undefined
          }
        />
      )}

      {/* Inline Dispute Form */}
      {disputeOpen && escrow.status === "held" && (
        <form
          onSubmit={(e) => void handleSubmitDispute(e)}
          className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs"
        >
          <div className="min-w-60 flex-1">
            <label
              htmlFor="escrow-dispute-reason"
              className="mb-1 block font-bold text-amber-950"
            >
              Dispute Details
            </label>
            <input
              id="escrow-dispute-reason"
              type="text"
              required
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="e.g., Item did not match inspection condition / not delivered"
              className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={transitionEscrowMutation.isPending}
            className="rounded-xl bg-amber-700 px-4 py-2 font-bold text-white hover:bg-amber-800"
          >
            Submit Escrow Dispute
          </button>
        </form>
      )}

      {/* Chronological Timeline */}
      <ol className="mt-5 space-y-3">
        {escrow.timeline.map((evt) => (
          <li
            key={evt.id}
            className="flex items-start gap-3 border-l-2 border-slate-200 pl-3.5 text-xs"
          >
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-700">
                  {evt.status}
                </span>
                <span className="font-semibold text-slate-900">
                  {evt.actor}
                </span>
                <span className="text-slate-400">
                  {new Date(evt.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="mt-0.5 text-slate-600">{evt.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
