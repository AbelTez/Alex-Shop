import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Promo code handed to new newsletter subscribers. Must exist in couponsApi. */
export const NEWSLETTER_WELCOME_CODE = "WELCOME10";

function loadSubscribers() {
  return readApiStorage(API_STORAGE_KEYS.NEWSLETTER, []);
}

/**
 * Subscribes an email to the newsletter and returns the welcome promo code.
 * Re-subscribing an existing address is a no-op that still returns the code.
 */
export function subscribeToNewsletter(email, options = {}) {
  return simulateNetwork(() => {
    const normalized = String(email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized)) {
      throw new ApiError(
        400,
        "Please enter a valid email address.",
        "VALIDATION_ERROR",
      );
    }

    const subscribers = loadSubscribers();
    const existing = subscribers.find((item) => item.email === normalized);

    if (existing) {
      return {
        email: normalized,
        promoCode: NEWSLETTER_WELCOME_CODE,
        alreadySubscribed: true,
      };
    }

    writeApiStorage(API_STORAGE_KEYS.NEWSLETTER, [
      ...subscribers,
      { email: normalized, subscribedAt: new Date().toISOString() },
    ]);

    return {
      email: normalized,
      promoCode: NEWSLETTER_WELCOME_CODE,
      alreadySubscribed: false,
    };
  }, options);
}

/** Lists newsletter subscribers (admin-facing). */
export function getNewsletterSubscribers(options = {}) {
  return simulateNetwork(() => loadSubscribers(), options);
}

/**
 * Stores a contact-form enquiry so the Contact page has a real submit target.
 */
export function submitContactMessage(
  { name, email, subject, message } = {},
  options = {},
) {
  return simulateNetwork(() => {
    const errors = {};
    if (!String(name || "").trim()) errors.name = "Name is required.";
    if (!EMAIL_PATTERN.test(String(email || "").trim())) {
      errors.email = "Valid email address is required.";
    }
    if (!String(message || "").trim()) errors.message = "Message is required.";

    if (Object.keys(errors).length > 0) {
      const err = new ApiError(
        400,
        "Please correct the highlighted fields.",
        "VALIDATION_ERROR",
      );
      err.fieldErrors = errors;
      throw err;
    }

    const messages = readApiStorage(API_STORAGE_KEYS.CONTACT_MESSAGES, []);
    const record = {
      _id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      subject: String(subject || "General enquiry").trim(),
      message: String(message).trim(),
      createdAt: new Date().toISOString(),
    };

    writeApiStorage(API_STORAGE_KEYS.CONTACT_MESSAGES, [...messages, record]);
    return record;
  }, options);
}
