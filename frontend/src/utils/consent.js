/**
 * Cookie-consent state, shared by the banner UI and the analytics layer.
 *
 * "necessary-only" and "all" are the two recorded choices; an empty value
 * means the visitor has not chosen yet.
 */

export const CONSENT_STORAGE_KEY = "rabbit_client_cookie_consent_v1";
export const CONSENT_CHANGED_EVENT = "rabbit:cookie-consent-changed";

/** Reads the stored consent choice, or "" when unset/unavailable. */
export function readConsent() {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

/** Persists a consent choice and notifies listeners in this tab. */
export function writeConsent(value) {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT));
  } catch {
    // Consent simply won't persist if storage is unavailable.
  }
}

/** True only when the visitor accepted optional analytics storage. */
export function hasAnalyticsConsent() {
  return readConsent() === "all";
}
