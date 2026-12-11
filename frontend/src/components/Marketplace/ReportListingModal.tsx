import { useState } from "react";
import { HiOutlineFlag, HiXMark } from "react-icons/hi2";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { REPORT_CATEGORY_OPTIONS } from "../../data/chatSeeds.ts";
import { useModerationMutations } from "../../hooks/queries/useModerationQueries.ts";
import { useModalBehavior } from "../../hooks/useModalBehavior.ts";
import type { ListingReportCategory } from "../../types/chat.ts";
import type { Listing } from "../../types/listing.ts";

export interface ReportListingModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Sends a structured listing abuse/scam report directly into the Admin
 * Moderation Queue (/admin/moderation).
 */
export default function ReportListingModal({
  listing,
  isOpen,
  onClose,
}: ReportListingModalProps) {
  const { user } = useAuth();
  const { reportListingMutation } = useModerationMutations();
  const dialogRef = useModalBehavior<HTMLDivElement>({ isOpen, onClose });

  const [category, setCategory] =
    useState<ListingReportCategory>("scam_prepayment");
  const [details, setDetails] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) {
      toast.error("Provide brief details so moderators can review quickly.");
      return;
    }
    try {
      await reportListingMutation.mutateAsync({
        listingId: listing._id,
        reporterName: user?.name || "Marketplace Shopper",
        reporterEmail: user?.email || "shopper@example.com",
        category,
        details: details.trim(),
      });
      toast.success("Report submitted to Rabbit Moderation Desk.");
      setDetails("");
      onClose();
    } catch (err) {
      toast.error((err as Error).message || "Could not submit report.");
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-listing-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-red-600">
              <HiOutlineFlag className="h-4 w-4" />
              Trust & Safety Report
            </p>
            <h2
              id="report-listing-title"
              className="mt-1 text-lg font-bold text-slate-900"
            >
              Report “{listing.name}”
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="rounded-full border border-gray-200 p-1.5 text-slate-600 hover:border-black"
          >
            <HiXMark className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="report-category"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Policy Issue
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ListingReportCategory)
              }
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {REPORT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-details"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Details for Moderator Review
            </label>
            <textarea
              id="report-details"
              rows={3}
              required
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain what seemed suspicious or inaccurate..."
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs focus:border-black focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-bold text-slate-700 hover:border-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reportListingMutation.isPending}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-red-700 disabled:opacity-50"
            >
              {reportListingMutation.isPending
                ? "Submitting..."
                : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
