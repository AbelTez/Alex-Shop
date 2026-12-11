import {
  HiOutlineCurrencyDollar,
  HiOutlineGlobeAlt,
  HiOutlineMapPin,
  HiOutlineScale,
  HiOutlineSignal,
} from "react-icons/hi2";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { MARKETPLACE_LOCATIONS } from "../../data/locations.ts";

const QUICK_VERTICALS = [
  { label: "All Marketplace", path: "/collections/all" },
  { label: "Smartphones (Buy Now)", path: "/collections/smartphones" },
  { label: "Vehicles (Direct Deal)", path: "/collections/cars" },
  { label: "Plumbing (Book)", path: "/collections/plumbing" },
];

/**
 * Persistent marketplace bar surfacing the Ethiopia location selector, USD/ETB
 * Intl currency switcher, compare drawer launcher, and quick vertical shortcuts.
 */
export default function MarketplaceBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currency,
    setCurrency,
    locale,
    setLocale,
    t,
    dataSaver,
    toggleDataSaver,
    isOnline,
    offlineDraftsCount,
    syncOfflineDraftsNow,
    selectedLocation,
    setSelectedLocation,
    compareIds,
    openCompare,
  } = useMarketplace();

  const handleLocationChange = (nextSlug: string) => {
    setSelectedLocation(nextSlug);
    if (pathname.startsWith("/collections")) {
      const next = new URLSearchParams(searchParams);
      if (!nextSlug || nextSlug === "all") {
        next.delete("location");
      } else {
        next.set("location", nextSlug);
      }
      next.delete("page");
      setSearchParams(next);
    }
  };

  return (
    <div className="border-t border-gray-100 bg-slate-50/90 text-xs text-slate-700">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-2 lg:px-10">
        {/* Left: Ethiopia Location Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <HiOutlineMapPin
              className="h-4 w-4 text-rabbit-red"
              aria-hidden="true"
            />
            <span className="sr-only">Location filter</span>
            <select
              aria-label="Filter marketplace by Ethiopian city or sub-city"
              value={selectedLocation}
              onChange={(event) => handleLocationChange(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 shadow-2xs focus:border-black focus:outline-none"
            >
              {MARKETPLACE_LOCATIONS.map((loc) => (
                <option key={loc.slug} value={loc.slug}>
                  {loc.label}
                </option>
              ))}
            </select>
          </label>

          {selectedLocation !== "all" && !pathname.startsWith("/collections") && (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/collections/all?location=${encodeURIComponent(selectedLocation)}`,
                )
              }
              className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              Browse listings here →
            </button>
          )}
        </div>

        {/* Center: Quick Vertical Shortcuts on larger screens */}
        <div className="hidden items-center gap-4 lg:flex">
          {QUICK_VERTICALS.map((v) => {
            const active = pathname === v.path;
            return (
              <Link
                key={v.path}
                to={v.path}
                className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                {v.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Data Saver, Offline Queue, Language Switcher, Seller Studio, Currency & Compare */}
        <div className="flex flex-wrap items-center gap-2">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
              {t("bar.offline")}
            </span>
          )}

          {offlineDraftsCount > 0 && (
            <button
              type="button"
              onClick={() => void syncOfflineDraftsNow()}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900 hover:bg-emerald-100"
            >
              {t("bar.queuedDrafts", { count: offlineDraftsCount })} ·{" "}
              {t("bar.syncNow")}
            </button>
          )}

          <button
            type="button"
            aria-pressed={dataSaver}
            onClick={toggleDataSaver}
            title="Compress images and trim animations for 3G connections"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
              dataSaver
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-black"
            }`}
          >
            <HiOutlineSignal className="h-3.5 w-3.5" aria-hidden="true" />
            {dataSaver ? t("bar.dataSaverOn") : t("bar.dataSaver")}
          </button>

          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
          >
            <HiOutlineGlobeAlt
              className="mx-1 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            {(
              [
                { code: "en", label: "EN" },
                { code: "am", label: "አማ" },
              ] as const
            ).map((lang) => (
              <button
                key={lang.code}
                type="button"
                aria-pressed={locale === lang.code}
                onClick={() => setLocale(lang.code)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                  locale === lang.code
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <Link
            to="/seller/dashboard"
            className="hidden rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 transition hover:border-black sm:inline-flex"
          >
            {t("bar.sellerHub")}
          </Link>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={openCompare}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900 bg-white px-3 py-1 font-semibold text-slate-900 transition hover:bg-slate-900 hover:text-white"
            >
              <HiOutlineScale className="h-3.5 w-3.5" />
              Compare ({compareIds.length}/3)
            </button>
          )}

          <div
            role="group"
            aria-label="Currency selector"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
          >
            <HiOutlineCurrencyDollar
              className="mx-1.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            {(["USD", "ETB"] as const).map((code) => {
              const active = currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCurrency(code)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
