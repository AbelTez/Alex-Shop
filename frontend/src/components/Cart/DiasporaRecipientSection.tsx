import { HiOutlineGlobeAlt, HiOutlineMapPin, HiOutlinePhone } from "react-icons/hi2";
import { MARKETPLACE_LOCATIONS } from "../../data/locations.ts";
import {
  DIASPORA_RELATIONSHIPS,
  type DiasporaRecipientDetails,
} from "../../utils/checkoutHelpers.ts";
import { formatEthiopianPhone } from "../../utils/ethiopianDate.ts";

const ETHIOPIA_CITIES = Array.from(
  new Set(MARKETPLACE_LOCATIONS.map((loc) => loc.city).filter(Boolean)),
);

const ADDIS_SUBCITIES = MARKETPLACE_LOCATIONS.filter(
  (loc) => loc.city === "Addis Ababa" && Boolean(loc.subCity),
).map((loc) => loc.subCity as string);

const PAYER_COUNTRIES = [
  "United States",
  "Canada",
  "United Kingdom",
  "Germany",
  "United Arab Emirates",
  "Saudi Arabia",
  "Australia",
  "Other Diaspora",
] as const;

interface DiasporaRecipientSectionProps {
  diaspora: DiasporaRecipientDetails;
  onChange: (next: DiasporaRecipientDetails) => void;
  onFillDemo: () => void;
  fieldErrors: Record<string, string>;
  onClearError: (key: string) => void;
  t: (key: string) => string;
}

/**
 * Modular checkout panel enabling overseas USD buyers to designate a local
 * Ethiopian family recipient (`+251` mobile + Addis sub-city / city) for
 * local delivery and OTP/QR Escrow handoff.
 */
export default function DiasporaRecipientSection({
  diaspora,
  onChange,
  onFillDemo,
  fieldErrors,
  onClearError,
  t,
}: DiasporaRecipientSectionProps) {
  const isAddisAbaba =
    diaspora.recipientCity.trim().toLowerCase() === "addis ababa";

  const handleToggle = (enabled: boolean) => {
    onChange({
      ...diaspora,
      enabled,
      settlementCurrency: "USD",
      recipientCity: diaspora.recipientCity || "Addis Ababa",
      recipientSubCity:
        (diaspora.recipientCity || "Addis Ababa") === "Addis Ababa"
          ? diaspora.recipientSubCity || "Bole"
          : "",
      payerCountry: diaspora.payerCountry || "United States",
    });
  };

  return (
    <section className="rounded-2xl border border-indigo-200 bg-linear-to-br from-indigo-50/50 via-white to-emerald-50/40 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-indigo-900">
              <HiOutlineGlobeAlt className="h-3.5 w-3.5" aria-hidden="true" />
              {t("diaspora.modeBadge")}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold text-gray-900">
            {t("diaspora.modeTitle")}
          </h2>
          <p className="mt-1 text-xs text-gray-600">
            Order from abroad and settle safely in <strong className="text-gray-900">USD ($)</strong>{" "}
            while your family in Ethiopia receives doorstep or hub delivery via a
            6-digit release PIN.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-2xs transition hover:border-black">
          <input
            id="diaspora-mode-toggle"
            type="checkbox"
            checked={diaspora.enabled}
            onChange={(e) => handleToggle(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
          />
          <span>Buy for Family in Ethiopia</span>
        </label>
      </div>

      {diaspora.enabled && (
        <div className="mt-5 space-y-4 border-t border-indigo-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-950">
            <span>{t("diaspora.usdLockNote")}</span>
            <button
              type="button"
              onClick={onFillDemo}
              className="shrink-0 rounded-full border border-emerald-400 bg-white px-3 py-1 text-[11px] font-bold text-emerald-900 transition hover:border-black"
            >
              Fill Sample Diaspora Order
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="diaspora-payer-name"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Diaspora Payer Full Name (Optional)
              </label>
              <input
                id="diaspora-payer-name"
                type="text"
                value={diaspora.payerName || ""}
                onChange={(e) =>
                  onChange({ ...diaspora, payerName: e.target.value })
                }
                placeholder="e.g. Dawit Kebede"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="diaspora-payer-country"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Payer Location (Billing Country)
              </label>
              <select
                id="diaspora-payer-country"
                value={diaspora.payerCountry || "United States"}
                onChange={(e) =>
                  onChange({ ...diaspora, payerCountry: e.target.value })
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              >
                {PAYER_COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="diaspora-recipient-name"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Ethiopian Recipient Full Name
              </label>
              <input
                id="diaspora-recipient-name"
                type="text"
                required
                aria-invalid={Boolean(fieldErrors.diasporaRecipientName)}
                value={diaspora.recipientName}
                onChange={(e) => {
                  onClearError("diasporaRecipientName");
                  onChange({ ...diaspora, recipientName: e.target.value });
                }}
                placeholder="e.g. Tigist Alemu"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
              {fieldErrors.diasporaRecipientName && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.diasporaRecipientName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="diaspora-relationship"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Relationship to Recipient
              </label>
              <select
                id="diaspora-relationship"
                value={diaspora.recipientRelationship || "Mother"}
                onChange={(e) =>
                  onChange({
                    ...diaspora,
                    recipientRelationship: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              >
                {DIASPORA_RELATIONSHIPS.map((rel) => (
                  <option key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="diaspora-recipient-phone"
                className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-700"
              >
                <HiOutlinePhone className="h-3.5 w-3.5" aria-hidden="true" />
                Recipient Ethiopian Mobile (+251)
              </label>
              <input
                id="diaspora-recipient-phone"
                type="tel"
                required
                aria-invalid={Boolean(fieldErrors.diasporaRecipientPhone)}
                value={diaspora.recipientPhone}
                onChange={(e) => {
                  onClearError("diasporaRecipientPhone");
                  onChange({ ...diaspora, recipientPhone: e.target.value });
                }}
                placeholder="+251 91 123 4567 or 0911234567"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
              {diaspora.recipientPhone.trim() && (
                <p className="mt-1 text-[11px] text-gray-600">
                  Formatted:{" "}
                  <span className="font-mono font-semibold text-gray-900">
                    {formatEthiopianPhone(diaspora.recipientPhone)}
                  </span>
                </p>
              )}
              {fieldErrors.diasporaRecipientPhone && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.diasporaRecipientPhone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="diaspora-recipient-city"
                className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-700"
              >
                <HiOutlineMapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Destination City (Ethiopia)
              </label>
              <select
                id="diaspora-recipient-city"
                required
                aria-invalid={Boolean(fieldErrors.diasporaRecipientCity)}
                value={diaspora.recipientCity}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  onClearError("diasporaRecipientCity");
                  onClearError("diasporaRecipientSubCity");
                  onChange({
                    ...diaspora,
                    recipientCity: nextCity,
                    recipientSubCity:
                      nextCity === "Addis Ababa"
                        ? diaspora.recipientSubCity || "Bole"
                        : "",
                  });
                }}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              >
                {ETHIOPIA_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              {fieldErrors.diasporaRecipientCity && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.diasporaRecipientCity}
                </p>
              )}
            </div>

            {isAddisAbaba && (
              <div>
                <label
                  htmlFor="diaspora-recipient-subcity"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Addis Ababa Sub-City
                </label>
                <select
                  id="diaspora-recipient-subcity"
                  required
                  aria-invalid={Boolean(fieldErrors.diasporaRecipientSubCity)}
                  value={diaspora.recipientSubCity || ""}
                  onChange={(e) => {
                    onClearError("diasporaRecipientSubCity");
                    onChange({
                      ...diaspora,
                      recipientSubCity: e.target.value,
                    });
                  }}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                >
                  <option value="">Select sub-city</option>
                  {ADDIS_SUBCITIES.map((subCity) => (
                    <option key={subCity} value={subCity}>
                      {subCity}
                    </option>
                  ))}
                  <option value="CMC">CMC / Summit</option>
                  <option value="Sarbet">Sarbet / Old Airport</option>
                </select>
                {fieldErrors.diasporaRecipientSubCity && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.diasporaRecipientSubCity}
                  </p>
                )}
              </div>
            )}

            <div className={isAddisAbaba ? "md:col-span-1" : "md:col-span-2"}>
              <label
                htmlFor="diaspora-landmark"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Street, Neighborhood &amp; Landmark
              </label>
              <input
                id="diaspora-landmark"
                type="text"
                required
                aria-invalid={Boolean(fieldErrors.diasporaLandmark)}
                value={diaspora.recipientLandmark || ""}
                onChange={(e) => {
                  onClearError("diasporaLandmark");
                  onChange({ ...diaspora, recipientLandmark: e.target.value });
                }}
                placeholder="e.g. Bole Medhanialem, beside Harmony Hotel"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
              {fieldErrors.diasporaLandmark && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.diasporaLandmark}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="diaspora-note"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Delivery / Family Note (Optional)
              </label>
              <input
                id="diaspora-note"
                type="text"
                value={diaspora.familyNote || ""}
                onChange={(e) =>
                  onChange({ ...diaspora, familyNote: e.target.value })
                }
                placeholder="e.g. Call Tigist 30 mins before courier arrival"
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
