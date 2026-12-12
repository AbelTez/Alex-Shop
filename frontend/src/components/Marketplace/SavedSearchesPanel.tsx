import {
  HiOutlineBellAlert,
  HiOutlineCheck,
  HiOutlineTrash,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext.ts";

interface SavedSearchesPanelProps {
  compact?: boolean;
  onApply?: () => void;
}

/**
 * Shared Saved-Search Watchlists UI rendered inside Collection and Wishlist views,
 * highlighting live new-listing matches and price-drop alerts against the catalog.
 */
export default function SavedSearchesPanel({
  compact = false,
  onApply,
}: SavedSearchesPanelProps) {
  const {
    savedSearches,
    savedSearchEvaluations,
    removeSavedSearchAlert,
    markSavedSearchSeen,
  } = useMarketplace();

  if (savedSearches.length === 0) {
    if (compact) return null;
    return (
      <section
        id="saved-searches"
        aria-label="Saved search alerts"
        className="mt-10 rounded-2xl border border-dashed border-gray-300 bg-gray-50/70 p-6 text-center"
      >
        <HiOutlineBellAlert className="mx-auto h-7 w-7 text-gray-400" aria-hidden="true" />
        <h2 className="mt-2 text-base font-bold text-gray-900">
          No Saved Search Alerts Yet
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          Filter any category or price cap on Collections and click{" "}
          <strong>Save Search Alert</strong> to track new arrivals and price drops.
        </p>
      </section>
    );
  }

  return (
    <section
      id="saved-searches"
      aria-label="Saved search watchlists"
      className={
        compact
          ? "mb-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4"
          : "mt-10 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HiOutlineBellAlert
            className="h-4 w-4 text-indigo-800"
            aria-hidden="true"
          />
          <h2 className="text-sm font-bold text-slate-900">
            Saved Search Alerts ({savedSearches.length})
          </h2>
        </div>
        <span className="text-[11px] text-slate-500">
          Live matched against published listings
        </span>
      </div>

      <div className="space-y-2.5">
        {savedSearches.map((alert) => {
          const ev = savedSearchEvaluations[alert.id];
          const matchedCount = ev?.matchedCount ?? alert.baselineListingIds.length;
          const newCount = ev?.newMatchListings.length ?? 0;
          const dropCount = ev?.priceDropListings.length ?? 0;

          return (
            <div
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={alert.path}
                    onClick={onApply}
                    className="font-bold text-slate-900 hover:underline"
                  >
                    {alert.label}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {matchedCount} {matchedCount === 1 ? "match" : "matches"}
                  </span>
                  {newCount > 0 && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      {newCount} New {newCount === 1 ? "Match" : "Matches"}
                    </span>
                  )}
                  {dropCount > 0 && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      {dropCount} Price {dropCount === 1 ? "Drop" : "Drops"}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {(newCount > 0 || dropCount > 0) && (
                  <button
                    type="button"
                    onClick={() => markSavedSearchSeen(alert.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 transition hover:border-black"
                  >
                    <HiOutlineCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark Seen
                  </button>
                )}
                <Link
                  to={alert.path}
                  onClick={onApply}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-800 transition hover:border-black"
                >
                  Open
                </Link>
                <button
                  type="button"
                  onClick={() => removeSavedSearchAlert(alert.id)}
                  aria-label={`Remove saved search ${alert.label}`}
                  className="rounded-lg border border-gray-200 p-1 text-gray-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                >
                  <HiOutlineTrash className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
