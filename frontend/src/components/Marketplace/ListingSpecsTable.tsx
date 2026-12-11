import {
  formatAttributeValue,
  getSpecAttributesForCategory,
} from "../../data/attributeRegistry.ts";
import { formatListingLocation } from "../../data/locations.ts";
import { isBookingListing, isBuyNowListing, isContactSellerListing, type Listing, type ListingVariant } from "../../types/listing.ts";

interface ListingSpecsTableProps {
  listing: Listing;
  activeVariant?: ListingVariant | null;
}

/**
 * Schema-driven specifications table rendered directly on every listing detail page.
 * Adapts automatically from clothing attributes to smartphones, cars, and services.
 */
export default function ListingSpecsTable({
  listing,
  activeVariant = null,
}: ListingSpecsTableProps) {
  const schemaFields = getSpecAttributesForCategory(
    listing.categoryId || listing.category,
  );

  const dynamicRows = schemaFields
    .map((field) => {
      const rawValue =
        listing.attributes?.[field.key] ??
        (listing as unknown as Record<string, unknown>)[field.key];
      if (rawValue === undefined || rawValue === null || rawValue === "") {
        return null;
      }
      return {
        key: field.key,
        label: field.label,
        value: formatAttributeValue(
          field,
          rawValue as string | number | boolean | string[],
        ),
      };
    })
    .filter((row): row is { key: string; label: string; value: string } =>
      Boolean(row),
    );

  const baseRows: Array<{ key: string; label: string; value: string }> = [
    ...(listing.brand
      ? [{ key: "brand", label: "Brand / Provider", value: listing.brand }]
      : []),
    {
      key: "location",
      label: "Location",
      value: formatListingLocation(listing.location),
    },
    ...(isContactSellerListing(listing)
      ? [{ key: "condition", label: "Condition", value: listing.condition }]
      : isBuyNowListing(listing) && listing.condition
        ? [{ key: "condition", label: "Condition", value: listing.condition }]
        : []),
    ...(isBookingListing(listing)
      ? [
          {
            key: "pricingModel",
            label: "Billing Model",
            value:
              listing.pricingModel.charAt(0).toUpperCase() +
              listing.pricingModel.slice(1),
          },
          ...(listing.serviceArea?.length
            ? [
                {
                  key: "serviceArea",
                  label: "Coverage Areas",
                  value: listing.serviceArea.join(", "),
                },
              ]
            : []),
        ]
      : []),
    ...(activeVariant?.sku
      ? [{ key: "sku", label: "Variant SKU", value: activeVariant.sku }]
      : []),
  ];

  const rows = [...baseRows, ...dynamicRows];
  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="listing-specs-heading"
      className="mt-8 rounded-2xl border border-gray-200 bg-slate-50/70 p-5"
    >
      <h2
        id="listing-specs-heading"
        className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-slate-500"
      >
        Specifications & Key Facts
      </h2>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex items-baseline justify-between gap-3 border-b border-gray-200/70 pb-2 text-sm"
          >
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="text-right font-semibold text-slate-900">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
