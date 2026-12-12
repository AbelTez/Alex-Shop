import { HiOutlineBellAlert, HiOutlineScale } from "react-icons/hi2";
import { Link, useLocation } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  LocationSelect,
  RegionalPreferencesControls,
} from "./MarketplaceControls.tsx";

interface MarketplaceBarProps {
  showLocation?: boolean;
}

/**
 * Tier 2 marketplace strip: unified horizontal category navigation across all
 * screen sizes (scrollable chips on mobile), live offline/draft queue status,
 * comparison badge, and desktop Data Saver / Amharic / Currency toggles.
 */
export default function MarketplaceBar({
  showLocation = true,
}: MarketplaceBarProps) {
  const { pathname } = useLocation();
  const {
    t,
    isOnline,
    offlineDraftsCount,
    syncOfflineDraftsNow,
    compareIds,
    openCompare,
    savedSearches,
    totalSavedSearchUnreadCount,
  } = useMarketplace();

  const categoryLinks = [
    { label: t("nav.all"), path: "/collections/all" },
    { label: t("nav.men"), path: "/collections/men" },
    { label: t("nav.women"), path: "/collections/women" },
    { label: t("nav.phones"), path: "/collections/smartphones" },
    { label: t("nav.cars"), path: "/collections/cars" },
    { label: t("nav.plumbing"), path: "/collections/plumbing" },
  ];

  return (
    <div className="border-t border-gray-100 bg-slate-50/90 text-xs text-slate-700">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-1.5 sm:px-5 lg:px-8">
        {/* Optional Standalone Location (hidden inside Header because NavBar owns Location) */}
        {showLocation && (
          <div className="hidden shrink-0 sm:block">
            <LocationSelect />
          </div>
        )}

        {/* Unified Single-Row Category Strip (Horizontally Scrollable on Mobile) */}
        <nav
          aria-label="Marketplace categories"
          className="no-scrollbar min-w-0 flex-1 overflow-x-auto"
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            {categoryLinks.map((item) => {
              const active = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-200/75 hover:text-slate-950"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Right: Offline / Queued Drafts, Compare, and Desktop Regional Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isOnline && (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
              {t("bar.offline")}
            </span>
          )}

          {offlineDraftsCount > 0 && (
            <button
              type="button"
              onClick={() => void syncOfflineDraftsNow()}
              className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900 hover:bg-emerald-100"
            >
              {t("bar.queuedDrafts", { count: offlineDraftsCount })} ·{" "}
              {t("bar.syncNow")}
            </button>
          )}

          {savedSearches.length > 0 && (
            <Link
              to="/wishlist#saved-searches"
              className="inline-flex h-7 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-950 transition hover:border-black"
            >
              <HiOutlineBellAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {`Alerts (${
                totalSavedSearchUnreadCount > 0
                  ? `${totalSavedSearchUnreadCount} new`
                  : savedSearches.length
              })`}
            </Link>
          )}

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={openCompare}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-slate-900 bg-white px-2.5 text-[11px] font-semibold text-slate-900 transition hover:bg-slate-900 hover:text-white"
            >
              <HiOutlineScale className="h-3.5 w-3.5" aria-hidden="true" />
              Compare ({compareIds.length}/3)
            </button>
          )}

          {/* Desktop/Tablet Toggles (Mobile accesses them comfortably in Mobile Drawer) */}
          <div className="hidden md:flex">
            <RegionalPreferencesControls variant="bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
