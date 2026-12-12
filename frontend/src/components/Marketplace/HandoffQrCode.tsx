import { useMemo } from "react";
import { HiOutlineClipboardDocument, HiOutlineKey } from "react-icons/hi2";
import { toast } from "sonner";
import {
  buildDiasporaFamilyShareMessage,
  type DiasporaRecipientDetails,
} from "../../utils/checkoutHelpers.ts";
import {
  buildEscrowHandoffPayload,
  formatHandoffPin,
  generateQrMatrix,
} from "../../utils/qrSvg.ts";

interface HandoffQrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

/**
 * Pure SVG QR verification badge representing the buyer's one-time Escrow handoff token.
 */
export default function HandoffQrCode({
  value,
  size = 96,
  label = "Escrow handoff verification QR code",
}: HandoffQrCodeProps) {
  const matrix = useMemo(() => generateQrMatrix(value, 21), [value]);
  const gridSize = matrix.length;

  return (
    <div
      className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 shadow-2xs"
      style={{ width: size + 16, height: size + 16 }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${gridSize} ${gridSize}`}
        role="img"
        aria-label={label}
        shapeRendering="crispEdges"
      >
        <rect width={gridSize} height={gridSize} fill="#ffffff" />
        {matrix.map((row, rIdx) =>
          row.map((filled, cIdx) =>
            filled ? (
              <rect
                key={`${rIdx}-${cIdx}`}
                x={cIdx}
                y={rIdx}
                width={1}
                height={1}
                fill="#0f172a"
              />
            ) : null,
          ),
        )}
      </svg>
    </div>
  );
}

interface BuyerHandoffPassCardProps {
  orderId: string;
  handoffPin: string;
  handoffToken?: string;
  compact?: boolean;
  diasporaRecipient?: Pick<
    DiasporaRecipientDetails,
    "recipientName" | "recipientPhone" | "recipientCity" | "recipientSubCity" | "payerName"
  >;
}

/**
 * Shared Buyer Handoff Pass card surfacing the 6-digit release PIN and QR token
 * on both OrderConfirmationPage and EscrowTimelinePanel without duplicating UI logic.
 */
export function BuyerHandoffPassCard({
  orderId,
  handoffPin,
  handoffToken,
  compact = false,
  diasporaRecipient,
}: BuyerHandoffPassCardProps) {
  const token =
    handoffToken || buildEscrowHandoffPayload(orderId, handoffPin);

  const handleCopyPin = () => {
    try {
      void navigator.clipboard?.writeText(handoffPin);
      toast.success(`Handoff PIN ${formatHandoffPin(handoffPin)} copied.`);
    } catch {
      toast.info(`Your 6-digit handoff PIN is ${handoffPin}.`);
    }
  };

  const handleCopyFamilyPass = () => {
    if (!diasporaRecipient) return;
    const msg = buildDiasporaFamilyShareMessage({
      orderId,
      handoffPin,
      recipientName: diasporaRecipient.recipientName,
      city: diasporaRecipient.recipientCity,
      subCity: diasporaRecipient.recipientSubCity,
      payerName: diasporaRecipient.payerName,
    });
    try {
      void navigator.clipboard?.writeText(msg);
      toast.success(
        `Family handoff instructions copied for ${diasporaRecipient.recipientName}.`,
      );
    } catch {
      toast.info(msg);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 ${
        compact ? "p-4" : "mt-4 p-4"
      }`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
          <HiOutlineKey className="h-3.5 w-3.5" aria-hidden="true" />
          {diasporaRecipient
            ? "Diaspora Family Pickup / Inspection Handoff Pass"
            : "Buyer Pickup / Inspection Handoff Pass"}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            aria-label={`Handoff PIN ${handoffPin}`}
            className="rounded-xl border border-emerald-300 bg-white px-3.5 py-1.5 font-mono text-lg font-black tracking-[0.22em] text-slate-900 shadow-2xs"
          >
            {formatHandoffPin(handoffPin)}
          </span>
          <button
            type="button"
            onClick={handleCopyPin}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 transition hover:border-black"
          >
            <HiOutlineClipboardDocument className="h-3.5 w-3.5" />
            Copy PIN
          </button>
          {diasporaRecipient && (
            <button
              type="button"
              onClick={handleCopyFamilyPass}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-950 transition hover:border-black"
            >
              <HiOutlineClipboardDocument className="h-3.5 w-3.5" />
              Copy SMS / WhatsApp Pass for {diasporaRecipient.recipientName}
            </button>
          )}
        </div>
        <p className="text-xs text-emerald-950/85">
          {diasporaRecipient
            ? `Forward this 6-digit PIN to ${diasporaRecipient.recipientName} (${diasporaRecipient.recipientPhone}) in ${diasporaRecipient.recipientSubCity ? `${diasporaRecipient.recipientSubCity}, ` : ""}${diasporaRecipient.recipientCity} to share only upon pickup or inspection.`
            : "Share this 6-digit PIN or QR code with the merchant only upon pickup or in-person inspection to release Escrow funds."}
        </p>
      </div>

      <HandoffQrCode
        value={token}
        size={compact ? 76 : 92}
        label={`Handoff QR token for order ${orderId}`}
      />
    </div>
  );
}
