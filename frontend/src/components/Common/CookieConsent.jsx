import { useState } from "react";
import { Link } from "react-router-dom";
import { readConsent, writeConsent } from "../../utils/consent";

/**
 * Cookie consent banner. Strictly necessary storage (session, cart, wishlist)
 * always works; the choice here gates optional analytics storage, which
 * `utils/analytics.js` checks before dispatching any event.
 */
export default function CookieConsent() {
  // Read once on mount. This is a client-rendered SPA, so there is no server
  // pass to mismatch and no need to defer the read to an effect.
  const [consent, setConsent] = useState(() => readConsent() || "unset");

  const record = (value) => {
    writeConsent(value);
    setConsent(value);
  };

  if (consent !== "unset") return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <p className="text-xs leading-relaxed text-gray-600 sm:max-w-2xl">
          We use storage that is strictly necessary to keep you signed in and
          remember your cart. We&apos;d also like to set optional analytics
          storage to understand how the store is used. See our{" "}
          <Link
            to="/privacy-policy"
            className="font-semibold text-gray-900 underline hover:text-rabbit-red"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => record("necessary-only")}
            className="rounded-full border border-gray-300 px-5 py-2.5 text-xs font-semibold text-gray-900 transition hover:border-black"
          >
            Necessary only
          </button>
          <button
            type="button"
            onClick={() => record("all")}
            className="rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-gray-800"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
