import type { ListingLocation } from "../types/listing.ts";

export interface LocationOption {
  slug: string;
  label: string;
  city: string;
  subCity?: string;
  parentSlug?: string;
}

/**
 * Ethiopian marketplace location hierarchy starting at All Ethiopia, expanding into
 * Addis Ababa sub-cities and major regional cities.
 */
export const MARKETPLACE_LOCATIONS: readonly LocationOption[] = [
  {
    slug: "all",
    label: "All Ethiopia",
    city: "",
  },
  {
    slug: "addis-ababa",
    label: "Addis Ababa (All)",
    city: "Addis Ababa",
  },
  {
    slug: "bole",
    label: "Bole · Addis Ababa",
    city: "Addis Ababa",
    subCity: "Bole",
    parentSlug: "addis-ababa",
  },
  {
    slug: "kazanchis",
    label: "Kazanchis · Addis Ababa",
    city: "Addis Ababa",
    subCity: "Kazanchis",
    parentSlug: "addis-ababa",
  },
  {
    slug: "yeka",
    label: "Yeka · Addis Ababa",
    city: "Addis Ababa",
    subCity: "Yeka",
    parentSlug: "addis-ababa",
  },
  {
    slug: "kirkos",
    label: "Kirkos · Addis Ababa",
    city: "Addis Ababa",
    subCity: "Kirkos",
    parentSlug: "addis-ababa",
  },
  {
    slug: "adama",
    label: "Adama",
    city: "Adama",
  },
  {
    slug: "hawassa",
    label: "Hawassa",
    city: "Hawassa",
  },
  {
    slug: "bahir-dar",
    label: "Bahir Dar",
    city: "Bahir Dar",
  },
];

/** Resolves a location option from slug or city/sub-city string cleanly. */
export function getLocationOption(
  slugOrName: string | null | undefined,
): LocationOption {
  const normalized = String(slugOrName || "all").trim().toLowerCase();
  if (!normalized || normalized === "all") return MARKETPLACE_LOCATIONS[0];

  return (
    MARKETPLACE_LOCATIONS.find(
      (loc) =>
        loc.slug === normalized ||
        loc.subCity?.toLowerCase() === normalized ||
        loc.city.toLowerCase() === normalized ||
        loc.label.toLowerCase() === normalized,
    ) || MARKETPLACE_LOCATIONS[0]
  );
}

/** Formats a concise location badge string for cards and details (`Bole, Addis Ababa` or `Hawassa`). */
export function formatListingLocation(
  location: ListingLocation | null | undefined,
): string {
  if (!location?.city) return "Ethiopia";
  if (location.subCity) return `${location.subCity}, ${location.city}`;
  return location.city;
}

/**
 * Matches a listing location (including service area arrays on bookings if supplied)
 * against a selected location slug or city/sub-city name.
 */
export function matchesListingLocation(
  location: ListingLocation | null | undefined,
  selectedSlugOrName: string | null | undefined,
  serviceArea: readonly string[] = [],
): boolean {
  const target = getLocationOption(selectedSlugOrName);
  if (target.slug === "all") return true;
  if (!location) return false;

  const listingCity = String(location.city || "").trim().toLowerCase();
  const listingSubCity = String(location.subCity || "").trim().toLowerCase();
  const areas = serviceArea.map((area) => String(area || "").trim().toLowerCase());

  if (target.subCity) {
    const targetSub = target.subCity.toLowerCase();
    const targetCity = target.city.toLowerCase();
    return (
      (listingCity === targetCity && listingSubCity === targetSub) ||
      areas.includes(targetSub)
    );
  }

  const targetCity = target.city.toLowerCase();
  return listingCity === targetCity || areas.includes(targetCity);
}
