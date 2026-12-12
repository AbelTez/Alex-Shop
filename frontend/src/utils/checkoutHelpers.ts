import { getCommissionRateForCategory } from "../data/sellers.ts";
import type { VendorSubOrder, VendorSubOrderItem } from "../types/seller.ts";
import { formatEthiopianPhone } from "./ethiopianDate.ts";
import { formatHandoffPin } from "./qrSvg.ts";
import {
  computeCartTotals,
  FREE_SHIPPING_THRESHOLD,
  type AppliedCoupon,
  type CartItem,
  type CartTotals,
} from "./cartHelpers.ts";

/**
 * Pure checkout shipping, destination tax, multi-vendor cart splitting,
 * commission breakdown, and form validation helpers.
 */

export interface ShippingMethodDefinition {
  id: "standard" | "express";
  name: string;
  etaDaysMin: number;
  etaDaysMax: number;
  etaLabel: string;
}

export const SHIPPING_METHODS: Record<
  "standard" | "express",
  ShippingMethodDefinition
> = {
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

export interface AddressSuggestion {
  address: string;
  city: string;
  postalCode: string;
  country: string;
}

export const ADDRESS_SUGGESTIONS: AddressSuggestion[] = [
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

/** Returns tax rate (0–1) based on shipping country. */
export function getTaxRateForCountry(country = ""): number {
  const normalized = String(country || "").trim().toLowerCase();
  if (!normalized) return 0.08;
  const entry = TAX_RATES.find((item) => item.matches.includes(normalized));
  return entry ? entry.rate : 0.1;
}

/** Calculates shipping cost and metadata for one merchant shipment. */
export function calculateCheckoutShipping({
  shippingMethodId = "standard",
  country = "",
  isFreeStandardShipping = false,
}: {
  shippingMethodId?: "standard" | "express" | string;
  country?: string;
  isFreeStandardShipping?: boolean;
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

/** Computes platform commission and guaranteed penny-exact net seller payout. */
export function calculateSubOrderCommission(
  discountedSubtotal: number,
  commissionRate: number,
): { platformCommission: number; sellerNetPayout: number } {
  const safeNet = Math.max(0, Number(discountedSubtotal) || 0);
  const platformCommission = Number((safeNet * commissionRate).toFixed(2));
  const sellerNetPayout = Number((safeNet - platformCommission).toFixed(2));
  return { platformCommission, sellerNetPayout };
}

export interface VendorSplitDraft {
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  items: VendorSubOrderItem[];
  subtotal: number;
  discount: number;
  discountedSubtotal: number;
  shippingMethod: string;
  shippingCost: number;
  isFreeShipping: boolean;
  tax: number;
  commissionRate: number;
  platformCommission: number;
  sellerNetPayout: number;
  total: number;
}

/**
 * Splits billable cart items by seller into independent merchant shipments with
 * proportional coupon allocation, per-vendor shipping evaluation, destination tax,
 * and category take-rate commission breakdown reconciling to the parent total.
 */
export function splitCheckoutBySeller({
  items = [],
  appliedCoupon = null,
  shippingMethodId = "standard",
  country = "",
  commissionOverrides,
}: {
  items?: CartItem[];
  appliedCoupon?: AppliedCoupon | null;
  shippingMethodId?: "standard" | "express" | string;
  country?: string;
  commissionOverrides?: Readonly<Record<string, number>>;
}): VendorSplitDraft[] {
  const billableItems = (Array.isArray(items) ? items : []).filter(
    (item) => !item?.isUnavailable && Number(item?.maxStock ?? 1) > 0,
  );
  if (billableItems.length === 0) return [];

  const parentTotals = computeCartTotals(billableItems, appliedCoupon);
  const hasFreeShippingCoupon =
    parentTotals.couponEligible && appliedCoupon?.type === "free_shipping";
  const taxRate = getTaxRateForCountry(country);

  const bySeller = new Map<
    string,
    { sellerName: string; sellerSlug?: string; items: VendorSubOrderItem[] }
  >();

  for (const item of billableItems) {
    const sellerId = item.sellerId || "seller-rabbit";
    const sellerName = item.sellerName || "Rabbit Flagship";
    if (!bySeller.has(sellerId)) {
      bySeller.set(sellerId, {
        sellerName,
        sellerSlug: item.sellerSlug,
        items: [],
      });
    }
    bySeller.get(sellerId)!.items.push({
      productId: item.productId,
      sku: item.sku,
      name: item.name,
      size: item.size,
      color: item.color,
      quantity: Math.max(0, Number(item.quantity) || 0),
      price: Number(item.price) || 0,
      image: item.image,
      sellerId,
      sellerName,
      categoryId: item.categoryId,
      ...(item.itemType ? { itemType: item.itemType } : {}),
      ...(item.serviceBooking ? { serviceBooking: item.serviceBooking } : {}),
    });
  }

  const drafts = Array.from(bySeller.entries()).map(([sellerId, group]) => {
    const subtotal = Number(
      group.items
        .reduce((sum, item) => sum + item.price * item.quantity, 0)
        .toFixed(2),
    );
    const share =
      parentTotals.subtotal > 0 ? subtotal / parentTotals.subtotal : 0;
    const allocatedDiscount =
      parentTotals.discountAmount > 0
        ? Number((parentTotals.discountAmount * share).toFixed(2))
        : 0;

    return {
      sellerId,
      sellerName: group.sellerName,
      sellerSlug: group.sellerSlug,
      items: group.items,
      subtotal,
      discount: allocatedDiscount,
    };
  });

  // Reconcile any 1-cent rounding drift onto the largest merchant basket
  if (parentTotals.discountAmount > 0 && drafts.length > 0) {
    const sumAllocated = Number(
      drafts.reduce((s, d) => s + d.discount, 0).toFixed(2),
    );
    const diff = Number((parentTotals.discountAmount - sumAllocated).toFixed(2));
    if (diff !== 0) {
      let maxIdx = 0;
      for (let i = 1; i < drafts.length; i += 1) {
        if (drafts[i].subtotal > drafts[maxIdx].subtotal) maxIdx = i;
      }
      drafts[maxIdx].discount = Number(
        (drafts[maxIdx].discount + diff).toFixed(2),
      );
    }
  }

  return drafts.map((draft) => {
    const discountedSubtotal = Number(
      Math.max(0, draft.subtotal - draft.discount).toFixed(2),
    );
    const isServiceOnlySplit =
      draft.items.length > 0 &&
      draft.items.every((line) => line.itemType === "service_booking");

    const isFreeVendorShipping =
      isServiceOnlySplit ||
      hasFreeShippingCoupon ||
      discountedSubtotal >= FREE_SHIPPING_THRESHOLD;

    const shipping = isServiceOnlySplit
      ? { name: "On-Site / Scheduled Service", cost: 0 }
      : calculateCheckoutShipping({
          shippingMethodId,
          country,
          isFreeStandardShipping: isFreeVendorShipping,
        });

    const tax = Number((discountedSubtotal * taxRate).toFixed(2));

    let rawCommission = 0;
    for (const line of draft.items) {
      const lineGross = line.price * line.quantity;
      const lineRatio = draft.subtotal > 0 ? lineGross / draft.subtotal : 0;
      const lineNet = discountedSubtotal * lineRatio;
      rawCommission +=
        lineNet * getCommissionRateForCategory(line.categoryId, commissionOverrides);
    }
    const platformCommission = Number(rawCommission.toFixed(2));
    const sellerNetPayout = Number(
      (discountedSubtotal - platformCommission).toFixed(2),
    );
    const commissionRate =
      discountedSubtotal > 0
        ? Number((platformCommission / discountedSubtotal).toFixed(4))
        : getCommissionRateForCategory(draft.items[0]?.categoryId, commissionOverrides);

    const total = Number(
      (discountedSubtotal + shipping.cost + tax).toFixed(2),
    );

    return {
      ...draft,
      discountedSubtotal,
      shippingMethod: shipping.name,
      shippingCost: shipping.cost,
      isFreeShipping: isFreeVendorShipping,
      tax,
      commissionRate,
      platformCommission,
      sellerNetPayout,
      total,
    };
  });
}

export function buildPersistedSubOrders(
  orderId: string,
  splits: VendorSplitDraft[],
  status = "Processing",
): VendorSubOrder[] {
  return splits.map((split, idx) => ({
    _id: `SUB-${orderId}-${idx + 1}`,
    sellerId: split.sellerId,
    sellerName: split.sellerName,
    sellerSlug: split.sellerSlug,
    status,
    trackingNumber: `TRK-${Math.floor(10000000 + Math.random() * 90000000)}`,
    items: split.items,
    subtotal: split.subtotal,
    discount: split.discount,
    discountedSubtotal: split.discountedSubtotal,
    shippingMethod: split.shippingMethod,
    shippingCost: split.shippingCost,
    tax: split.tax,
    commissionRate: split.commissionRate,
    platformCommission: split.platformCommission,
    sellerNetPayout: split.sellerNetPayout,
    total: split.total,
  }));
}

export interface CheckoutSummary extends CartTotals {
  shippingMethod: string;
  shippingMethodId: "standard" | "express";
  shippingEtaLabel: string;
  shippingCost: number;
  taxRate: number;
  tax: number;
  total: number;
  vendorCount: number;
  subOrders: VendorSplitDraft[];
  totalPlatformCommission: number;
  totalSellerNetPayout: number;
}

/**
 * Calculates full multi-vendor checkout pricing summary where parent totals equal
 * the exact sum of every merchant sub-order.
 */
export function calculateCheckoutSummary({
  items = [],
  appliedCoupon = null,
  shippingMethodId = "standard",
  country = "",
  commissionOverrides,
}: {
  items?: CartItem[];
  appliedCoupon?: AppliedCoupon | null;
  shippingMethodId?: "standard" | "express" | string;
  country?: string;
  commissionOverrides?: Readonly<Record<string, number>>;
}): CheckoutSummary {
  const cartTotals = computeCartTotals(items, appliedCoupon);
  const subOrders = splitCheckoutBySeller({
    items,
    appliedCoupon,
    shippingMethodId,
    country,
    commissionOverrides,
  });

  const baseShipping = calculateCheckoutShipping({
    shippingMethodId,
    country,
    isFreeStandardShipping: cartTotals.isFreeShipping,
  });

  const taxRate = getTaxRateForCountry(country);

  if (subOrders.length === 0) {
    return {
      ...cartTotals,
      shippingMethod: baseShipping.name,
      shippingMethodId: baseShipping.id,
      shippingEtaLabel: baseShipping.etaLabel,
      shippingCost: 0,
      taxRate,
      tax: 0,
      total: 0,
      vendorCount: 0,
      subOrders: [],
      totalPlatformCommission: 0,
      totalSellerNetPayout: 0,
    };
  }

  const shippingCost = Number(
    subOrders.reduce((sum, s) => sum + s.shippingCost, 0).toFixed(2),
  );
  const tax = Number(subOrders.reduce((sum, s) => sum + s.tax, 0).toFixed(2));
  const total = Number(
    subOrders.reduce((sum, s) => sum + s.total, 0).toFixed(2),
  );
  const totalPlatformCommission = Number(
    subOrders.reduce((sum, s) => sum + s.platformCommission, 0).toFixed(2),
  );
  const totalSellerNetPayout = Number(
    subOrders.reduce((sum, s) => sum + s.sellerNetPayout, 0).toFixed(2),
  );

  return {
    ...cartTotals,
    shippingMethod: baseShipping.name,
    shippingMethodId: baseShipping.id,
    shippingEtaLabel: baseShipping.etaLabel,
    shippingCost,
    taxRate,
    tax,
    total,
    vendorCount: subOrders.length,
    subOrders,
    totalPlatformCommission,
    totalSellerNetPayout,
  };
}

export interface ShippingAddressInput {
  firstName?: string;
  lastName?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
}

/** Validates customer email + shipping address fields. */
export function validateCheckoutContactAndShipping({
  email,
  shippingAddress,
}: {
  email?: string;
  shippingAddress?: ShippingAddressInput;
}): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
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

/** Validates simulated credit/debit card details. */
export function validateCardDetails({
  cardholderName = "",
  cardNumber = "",
  expiry = "",
  cvc = "",
}: {
  cardholderName?: string;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
}): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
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

export type EthiopianPaymentKind = "telebirr" | "cbe_birr" | "chapa";

export function isValidEthiopianMobileDigits(raw: string): boolean {
  const digits = String(raw || "").replace(/\D/g, "");
  let national = digits;
  if (digits.startsWith("251")) {
    national = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length === 10) {
    national = digits.slice(1);
  }
  return (
    national.length === 9 &&
    (national.startsWith("9") || national.startsWith("7"))
  );
}

/**
 * Validates Ethiopian localized payment details (Telebirr, CBE Birr, Chapa)
 * before holding funds in simulated marketplace escrow.
 */
export function validateEthiopianMobilePayment({
  method,
  phone = "",
  cbeAccount = "",
  chapaChannel = "Telebirr Wallet",
}: {
  method: EthiopianPaymentKind;
  phone?: string;
  cbeAccount?: string;
  chapaChannel?: string;
}): {
  isValid: boolean;
  errors: Record<string, string>;
  normalizedPhone: string;
} {
  const errors: Record<string, string> = {};
  const trimmedPhone = String(phone || "").trim();
  const trimmedAccount = String(cbeAccount || "").replace(/\s+/g, "");

  if (method === "telebirr") {
    if (!isValidEthiopianMobileDigits(trimmedPhone)) {
      errors.ethiopianPhone =
        "Enter a valid Ethiopian mobile number (e.g. +251 91 100 0000 or 0911000000).";
    }
  } else if (method === "cbe_birr") {
    const validPhone = isValidEthiopianMobileDigits(trimmedPhone);
    const validAccount = /^\d{10,13}$/.test(trimmedAccount);
    if (!validPhone && !validAccount) {
      errors.cbeAccount =
        "Enter a valid CBE account number (10–13 digits) or Ethiopian mobile number.";
    }
  } else if (method === "chapa") {
    if (!String(chapaChannel || "").trim()) {
      errors.chapaChannel = "Select a Chapa payment rail.";
    }
    if (!isValidEthiopianMobileDigits(trimmedPhone)) {
      errors.ethiopianPhone =
        "Enter a valid Ethiopian phone number for Chapa verification.";
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone: isValidEthiopianMobileDigits(trimmedPhone)
      ? formatEthiopianPhone(trimmedPhone)
      : trimmedPhone,
  };
}

export const DIASPORA_RELATIONSHIPS = [
  "Mother",
  "Father",
  "Sibling",
  "Spouse",
  "Extended Family",
  "Friend",
  "Representative",
] as const;

export interface DiasporaRecipientDetails {
  enabled: boolean;
  payerName?: string;
  payerCountry?: string;
  settlementCurrency: "USD";
  recipientName: string;
  recipientPhone: string;
  recipientRelationship?: string;
  recipientCity: string;
  recipientSubCity?: string;
  recipientLandmark?: string;
  familyNote?: string;
}

/**
 * Validates and normalizes "Diaspora Buy-for-Family in Ethiopia" recipient
 * metadata so overseas USD payers specify a reachable +251 recipient and
 * Ethiopian sub-city / city destination.
 */
export function validateDiasporaRecipient(
  input?: Partial<DiasporaRecipientDetails> | null,
): {
  isValid: boolean;
  errors: Record<string, string>;
  normalized: DiasporaRecipientDetails | null;
} {
  if (!input?.enabled) {
    return { isValid: true, errors: {}, normalized: null };
  }

  const errors: Record<string, string> = {};
  const recipientName = String(input.recipientName || "").trim();
  const rawPhone = String(input.recipientPhone || "").trim();
  const recipientCity = String(input.recipientCity || "").trim();
  const recipientSubCity = String(input.recipientSubCity || "").trim();
  const recipientLandmark = String(input.recipientLandmark || "").trim();
  const recipientRelationship =
    String(input.recipientRelationship || "Family").trim() || "Family";
  const payerName = String(input.payerName || "").trim();
  const payerCountry = String(input.payerCountry || "United States").trim();
  const familyNote = String(input.familyNote || "").trim();

  if (recipientName.length < 2) {
    errors.diasporaRecipientName =
      "Ethiopian recipient full name is required.";
  }

  if (!isValidEthiopianMobileDigits(rawPhone)) {
    errors.diasporaRecipientPhone =
      "Enter a valid Ethiopian +251 mobile number (e.g. +251 91 123 4567 or 0911234567).";
  }

  if (!recipientCity) {
    errors.diasporaRecipientCity = "Select the Ethiopian destination city.";
  }

  if (recipientCity.toLowerCase() === "addis ababa" && !recipientSubCity) {
    errors.diasporaRecipientSubCity =
      "Select an Addis Ababa sub-city for local handoff dispatch.";
  }

  if (recipientLandmark.length < 3) {
    errors.diasporaLandmark =
      "Enter a street, neighborhood, or landmark in Ethiopia.";
  }

  const normalizedPhone = isValidEthiopianMobileDigits(rawPhone)
    ? formatEthiopianPhone(rawPhone)
    : rawPhone;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      enabled: true,
      payerName: payerName || undefined,
      payerCountry: payerCountry || "United States",
      settlementCurrency: "USD",
      recipientName,
      recipientPhone: normalizedPhone,
      recipientRelationship,
      recipientCity,
      recipientSubCity: recipientSubCity || undefined,
      recipientLandmark,
      familyNote: familyNote || undefined,
    },
  };
}

/**
 * Projects a normalized Diaspora Ethiopian recipient onto the standard order
 * `shippingAddress` structure so Ethiopia destination shipping & 15% tax apply.
 */
export function buildDiasporaShippingAddress(
  recipient: Pick<
    DiasporaRecipientDetails,
    "recipientName" | "recipientPhone" | "recipientCity" | "recipientSubCity" | "recipientLandmark"
  >,
): ShippingAddressInput & { subCity?: string } {
  const nameParts = String(recipient.recipientName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = nameParts[0] || "Family";
  const lastName =
    nameParts.length > 1 ? nameParts.slice(1).join(" ") : "Recipient";
  const city = String(recipient.recipientCity || "Addis Ababa").trim();
  const subCity = String(recipient.recipientSubCity || "").trim();
  const landmark = String(recipient.recipientLandmark || "").trim();

  return {
    firstName,
    lastName,
    address:
      landmark || (subCity ? `${subCity}, ${city}` : `${city}, Ethiopia`),
    city,
    postalCode: "1000",
    country: "Ethiopia",
    phone: formatEthiopianPhone(recipient.recipientPhone),
    ...(subCity ? { subCity } : {}),
  };
}

/**
 * Formats an SMS/WhatsApp-ready handoff pass summary for a family recipient in
 * Ethiopia without leaking overseas payer card or billing details.
 */
export function buildDiasporaFamilyShareMessage({
  orderId,
  handoffPin,
  recipientName,
  city,
  subCity,
  payerName,
}: {
  orderId: string;
  handoffPin: string;
  recipientName: string;
  city: string;
  subCity?: string;
  payerName?: string;
}): string {
  const destination = subCity ? `${subCity}, ${city}` : city;
  const senderLabel = payerName ? `${payerName} via Rabbit Marketplace` : "Rabbit Marketplace";
  return `Hi ${recipientName || "there"}, ${senderLabel} sent order #${orderId} to ${destination}, Ethiopia. Share 6-digit Escrow PIN ${formatHandoffPin(handoffPin)} with the merchant only when inspecting or picking up the item.`;
}
