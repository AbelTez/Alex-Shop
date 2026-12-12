import type { BuyerRequest, SellerQuote } from "../types/request.ts";

/**
 * Seed demand for the reverse marketplace. Covers goods, vehicles, and
 * services so the schema-driven request form and seller lead feed can be
 * demonstrated against all three category families.
 *
 * Attribute keys and `select` option values come from
 * `CATEGORY_ATTRIBUTE_SCHEMAS`, including fields inherited from each parent
 * category — electronics for smartphones, vehicles for cars, services for
 * plumbing. Select values are strings because that is what the schema declares.
 */

export const SEED_BUYER_REQUESTS: BuyerRequest[] = [
  {
    _id: "req-100",
    buyerEmail: "guest@example.com",
    buyerName: "Guest Shopper",
    title: "Need an unlocked iPhone 14 Pro, 256GB, excellent condition",
    description:
      "Looking for an unlocked iPhone 14 Pro in deep purple or black with battery health above 90%. Must include the original charger and a local warranty. Can collect from Bole.",
    categoryId: "smartphones",
    attributes: {
      condition: "Certified Refurbished",
      warrantyMonths: 6,
      storageGb: "256",
      ramGb: "6",
      batteryHealth: 92,
      dualSim: true,
    },
    budgetMinUsd: 700,
    budgetMaxUsd: 950,
    location: "bole",
    status: "open",
    createdAt: "2026-12-06T09:15:00.000Z",
    expiresAt: "2026-12-20T09:15:00.000Z",
  },
  {
    _id: "req-101",
    buyerEmail: "guest@example.com",
    buyerName: "Guest Shopper",
    title: "Toyota Corolla 2016 or newer, low mileage, full service history",
    description:
      "Family car wanted. Automatic petrol, under 120,000 km, accident free with customs clearance documents and a full service history. Happy to inspect anywhere in Addis Ababa.",
    categoryId: "cars",
    attributes: {
      year: 2016,
      transmission: "Automatic",
      fuelType: "Petrol",
      make: "Toyota",
      model: "Corolla",
      mileageKm: 120000,
      bodyType: "Sedan",
    },
    budgetMinUsd: 12000,
    budgetMaxUsd: 17500,
    location: "addis-ababa",
    status: "open",
    createdAt: "2026-12-08T12:40:00.000Z",
    expiresAt: "2026-12-22T12:40:00.000Z",
  },
  {
    _id: "req-102",
    buyerEmail: "guest@example.com",
    buyerName: "Guest Shopper",
    title: "Full bathroom replumb for a two-bedroom apartment",
    description:
      "Need a licensed plumber to replace all supply and waste pipes in one bathroom, fit a new shower mixer, and pressure test the system. Water access is weekdays only.",
    categoryId: "plumbing",
    attributes: {
      yearsExperience: 5,
      emergencyAvailable: true,
      languages: ["Amharic", "English"],
      specialty: ["Pipe Installation", "Leak Detection"],
      licensed: true,
    },
    budgetMinUsd: 250,
    budgetMaxUsd: 600,
    location: "kazanchis",
    status: "open",
    createdAt: "2026-12-10T07:05:00.000Z",
    expiresAt: "2026-12-24T07:05:00.000Z",
  },
];

export const SEED_SELLER_QUOTES: SellerQuote[] = [
  {
    _id: "quo-200",
    requestId: "req-100",
    sellerId: "seller-techpulse",
    sellerName: "Bole Tech Hub",
    sellerSlug: "bole-tech-hub",
    priceUsd: 889,
    leadTimeDays: 2,
    message:
      "Unlocked iPhone 14 Pro 256GB in Deep Purple, battery health 94%, sealed accessories, 6-month showroom warranty. Pickup in Bole or same-day dispatch.",
    status: "pending",
    createdAt: "2026-12-06T15:30:00.000Z",
  },
  {
    _id: "quo-201",
    requestId: "req-100",
    sellerId: "seller-rabbit",
    sellerName: "Rabbit Flagship",
    sellerSlug: "rabbit-flagship",
    priceUsd: 975,
    leadTimeDays: 5,
    message:
      "We can source a brand-new sealed unit with a 12-month warranty. Slightly above your ceiling, but unopened rather than refurbished.",
    status: "pending",
    createdAt: "2026-12-07T08:10:00.000Z",
  },
  {
    _id: "quo-202",
    requestId: "req-102",
    sellerId: "seller-plumbing",
    sellerName: "CleanPipe Plumbing",
    sellerSlug: "cleanpipe-plumbing",
    priceUsd: 420,
    leadTimeDays: 4,
    message:
      "Full replumb including PPR supply lines, a new waste stack, shower mixer fitting, and a 6-bar pressure test. Two technicians over three working days.",
    status: "pending",
    createdAt: "2026-12-10T11:45:00.000Z",
  },
];
