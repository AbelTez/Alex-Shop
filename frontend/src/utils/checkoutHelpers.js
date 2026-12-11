import { computeCartTotals } from "./cartHelpers.js";

/**
 * Pure checkout shipping, destination tax, and form validation helpers.
 */

export const SHIPPING_METHODS = {
  standard: {
    id: "standard",
    name: "Standard Shipping",
    etaDaysMin: 4,
    etaDaysMax: 7,
    etaLabel: "4–7 business days",
  },
  express: {
    id: "express",
    name: "Express Shipping",
    etaDaysMin: 1,
    etaDaysMax: 2,
    etaLabel: "1–2 business days",
  },
};

const DOMESTIC_COUNTRIES = new Set(["united states", "us", "usa"]);

const TAX_RATES = [
  { matches: ["united states", "us", "usa"], rate: 0.08 },
  { matches: ["canada", "ca"], rate: 0.13 },
  { matches: ["united kingdom", "uk", "gb"], rate: 0.2 },
  { matches: ["ethiopia", "et"], rate: 0.15 },
];

export const ADDRESS_SUGGESTIONS = [
  {
    address: "123 Main St",
    city: "New York",
    postalCode: "10001",
    country: "United States",
  },
  {
    address: "350 Fifth Ave",
    city: "New York",
    postalCode: "10118",
    country: "United States",
  },
  {
    address: "456 Bole Road",
    city: "Addis Ababa",
    postalCode: "1000",
    country: "Ethiopia",
  },
  {
    address: "742 Evergreen Terrace",
    city: "Austin",
    postalCode: "78701",
    country: "United States",
  },
  {
    address: "221B Baker St",
    city: "London",
    postalCode: "NW1 6XE",
    country: "United Kingdom",
  },
];

/**
 * Returns tax rate (0–1) based on shipping country.
 * @param {string} country
 * @returns {number}
 */
export function getTaxRateForCountry(country = "") {
  const normalized = String(country || "").trim().toLowerCase();
  if (!normalized) return 0.08;
  const entry = TAX_RATES.find((item) => item.matches.includes(normalized));
  return entry ? entry.rate : 0.1;
}

/**
 * Calculates shipping cost and metadata from method, country, and free-shipping status.
 */
export function calculateCheckoutShipping({
  shippingMethodId = "standard",
  country = "",
  isFreeStandardShipping = false,
}) {
  const normalizedCountry = String(country || "").trim().toLowerCase();
  const isInternational =
    Boolean(normalizedCountry) && !DOMESTIC_COUNTRIES.has(normalizedCountry);

  if (shippingMethodId === "express") {
    return {
      ...SHIPPING_METHODS.express,
      cost: isInternational ? 22 : 15,
    };
  }

  return {
    ...SHIPPING_METHODS.standard,
    cost: isFreeStandardShipping ? 0 : isInternational ? 14 : 10,
  };
}

/**
 * Calculates full checkout pricing summary including coupon discount, shipping, and destination tax.
 */
export function calculateCheckoutSummary({
  items = [],
  appliedCoupon = null,
  shippingMethodId = "standard",
  country = "",
}) {
  const cartTotals = computeCartTotals(items, appliedCoupon);
  const shipping = calculateCheckoutShipping({
    shippingMethodId,
    country,
    isFreeStandardShipping: cartTotals.isFreeShipping,
  });
  const taxRate = getTaxRateForCountry(country);
  const tax =
    cartTotals.itemCount === 0
      ? 0
      : Number((cartTotals.discountedSubtotal * taxRate).toFixed(2));
  const total = Number(
    (cartTotals.discountedSubtotal + shipping.cost + tax).toFixed(2),
  );

  return {
    ...cartTotals,
    shippingMethod: shipping.name,
    shippingMethodId: shipping.id,
    shippingEtaLabel: shipping.etaLabel,
    shippingCost: shipping.cost,
    taxRate,
    tax,
    total,
  };
}

/**
 * Validates customer email + shipping address fields.
 */
export function validateCheckoutContactAndShipping({ email, shippingAddress }) {
  const errors = {};
  const trimmedEmail = String(email || "").trim();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = "Valid email address is required.";
  }

  if (!shippingAddress?.firstName?.trim()) {
    errors.firstName = "First name is required.";
  }
  if (!shippingAddress?.lastName?.trim()) {
    errors.lastName = "Last name is required.";
  }
  if (!shippingAddress?.address?.trim()) {
    errors.address = "Street address is required.";
  }
  if (!shippingAddress?.city?.trim()) {
    errors.city = "City is required.";
  }
  if (!shippingAddress?.postalCode?.trim()) {
    errors.postalCode = "Postal code is required.";
  }
  if (!shippingAddress?.country?.trim()) {
    errors.country = "Country is required.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates simulated credit/debit card details.
 */
export function validateCardDetails({
  cardholderName = "",
  cardNumber = "",
  expiry = "",
  cvc = "",
}) {
  const errors = {};
  const digitsOnly = String(cardNumber).replace(/\D/g, "");
  if (!cardholderName.trim()) {
    errors.cardholderName = "Cardholder name is required.";
  }
  if (digitsOnly.length < 13 || digitsOnly.length > 19) {
    errors.cardNumber = "Enter a valid 13–19 digit card number.";
  }
  const trimmedExpiry = String(expiry).trim();
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(trimmedExpiry)) {
    errors.expiry = "Use MM/YY format.";
  } else {
    // Reject cards whose expiry month has already passed. A card is valid
    // through the final day of its printed month.
    const [monthPart, yearPart] = trimmedExpiry.split("/");
    const now = new Date();
    const currentYear = now.getFullYear();
    const expiryYear = Math.floor(currentYear / 100) * 100 + Number(yearPart);
    const expiryMonth = Number(monthPart);

    if (
      expiryYear < currentYear ||
      (expiryYear === currentYear && expiryMonth < now.getMonth() + 1)
    ) {
      errors.expiry = "This card has expired.";
    }
  }
  if (!/^\d{3,4}$/.test(String(cvc).trim())) {
    errors.cvc = "Enter a 3 or 4 digit CVC.";
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
