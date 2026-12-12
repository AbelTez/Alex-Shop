import {
  HiOutlineCurrencyDollar,
  HiOutlineGlobeAlt,
  HiOutlineMapPin,
  HiOutlineSignal,
} from "react-icons/hi2";
import { useLocation, useSearchParams } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { MARKETPLACE_LOCATIONS } from "../../data/locations.ts";

interface LocationSelectProps {
  compact?: boolean;
  fullWidth?: boolean;
}

/**
 * Shared Ethiopian city/sub-city filter selector reused across the sticky header,
 * mobile search row, mobile drawer, and standalone MarketplaceBar.
 */
export function LocationSelect({
  compact = false,
  fullWidth = false,
}: LocationSelectProps) {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedLocation, setSelectedLocation } = useMarketplace();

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
    <div
      className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 transition hover:border-slate-300 focus-within:border-black focus-within:bg-white ${
        fullWidth ? "h-10 w-full justify-between" : compact ? "h-9 max-w-[138px]" : "h-9 max-w-[180px]"
      }`}
    >
      <HiOutlineMapPin
        className="h-3.5 w-3.5 shrink-0 text-rabbit-red"
        aria-hidden="true"
      />
      <select
        aria-label="Filter marketplace by Ethiopian city or sub-city"
        value={selectedLocation}
        onChange={(event) => handleLocationChange(event.target.value)}
        className={`w-full cursor-pointer truncate bg-transparent pr-1 text-xs font-semibold text-slate-900 focus:outline-none ${
          fullWidth ? "py-2" : "py-1"
        }`}
      >
        {MARKETPLACE_LOCATIONS.map((loc) => (
          <option key={loc.slug} value={loc.slug}>
            {loc.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface RegionalPreferencesControlsProps {
  variant?: "bar" | "drawer";
}

/**
 * Shared Data Saver, Amharic/English locale, and USD/ETB currency controls
 * adapted for slim desktop header strips or spacious mobile drawer controls.
 */
export function RegionalPreferencesControls({
  variant = "bar",
}: RegionalPreferencesControlsProps) {
  const { currency, setCurrency, locale, setLocale, t, dataSaver, toggleDataSaver } =
    useMarketplace();

  if (variant === "drawer") {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Language
            </p>
            <div
              role="group"
              aria-label="Mobile language selector"
              className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1"
            >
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
                  className={`min-h-[36px] rounded-lg text-xs font-bold transition ${
                    locale === lang.code
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Currency
            </p>
            <div
              role="group"
              aria-label="Mobile currency selector"
              className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1"
            >
              {(["USD", "ETB"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={currency === code}
                  onClick={() => setCurrency(code)}
                  className={`min-h-[36px] rounded-lg text-xs font-bold transition ${
                    currency === code
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={dataSaver}
          onClick={toggleDataSaver}
          className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold transition ${
            dataSaver
              ? "border-emerald-700 bg-emerald-700 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-black"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <HiOutlineSignal className="h-4 w-4" aria-hidden="true" />
            {dataSaver ? t("bar.dataSaverOn") : t("bar.dataSaver")}
          </span>
          <span className="text-[11px] font-semibold opacity-80">
            {dataSaver ? "3G Active" : "Off"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-pressed={dataSaver}
        onClick={toggleDataSaver}
        title="Compress images and trim animations for 3G connections"
        className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition ${
          dataSaver
            ? "border-emerald-700 bg-emerald-700 text-white"
            : "border-slate-200 bg-white text-slate-700 hover:border-black"
        }`}
      >
        <HiOutlineSignal className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden lg:inline">
          {dataSaver ? t("bar.dataSaverOn") : t("bar.dataSaver")}
        </span>
      </button>

      <div
        role="group"
        aria-label="Language selector"
        className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
      >
        <HiOutlineGlobeAlt
          className="mx-1 hidden h-3.5 w-3.5 text-slate-400 lg:block"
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
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold transition ${
              locale === lang.code
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {lang.label}
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-label="Currency selector"
        className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
      >
        <HiOutlineCurrencyDollar
          className="mx-1 hidden h-3.5 w-3.5 text-slate-400 lg:block"
          aria-hidden="true"
        />
        {(["USD", "ETB"] as const).map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={currency === code}
            onClick={() => setCurrency(code)}
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-wide transition ${
              currency === code
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {code}
          </button>
        ))}
      </div>
    </div>
  );
}
