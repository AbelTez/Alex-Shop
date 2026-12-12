import { useMemo, useState } from "react";
import {
  HiOutlineCalendarDays,
  HiOutlineCheckBadge,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useProducts } from "../../context/productContext";
import { isBuyNowListing, type Listing, type ListingVariant } from "../../types/listing";
import {
  buildBundledServiceCartItem,
  calculateBundleQuoteTotals,
  resolveCrossFlowBundles,
  type BundleOffering,
} from "../../utils/bundleHelpers";
import type { CartItem } from "../../utils/cartHelpers";

interface BundleCartControls {
  addItem: (
    product: Listing,
    variant: ListingVariant,
    quantity?: number,
  ) => { ok: boolean; addedQuantity: number; clamped?: boolean };
  addBundledServiceItem: (serviceCartItem: CartItem) => { ok: boolean };
  openDrawer: () => void;
}

interface CrossFlowBundlePanelProps {
  listing: Listing;
  activeVariant?: ListingVariant | null;
  primaryPriceUsd: number;
}

function BundleOfferingCard({
  listing,
  activeVariant,
  primaryPriceUsd,
  offering,
}: CrossFlowBundlePanelProps & { offering: BundleOffering }) {
  const { addItem, addBundledServiceItem, openDrawer } =
    useCart() as unknown as BundleCartControls;
  const { formatPrice } = useMarketplace();

  const slots = offering.serviceListing.availabilitySlots?.length
    ? offering.serviceListing.availabilitySlots
    : ["Tomorrow · 09:00 AM", "Tomorrow · 02:00 PM"];
  const areas = offering.serviceListing.serviceArea?.length
    ? offering.serviceListing.serviceArea
    : [offering.serviceListing.location?.subCity || "Bole"];

  const [selectedSlot, setSelectedSlot] = useState(slots[0]);
  const [selectedArea, setSelectedArea] = useState(areas[0]);

  const quoteTotals = useMemo(
    () => calculateBundleQuoteTotals({ primaryPriceUsd, offering }),
    [primaryPriceUsd, offering],
  );

  const isBuyAndBook = offering.bundleKind === "buy_and_book";
  const variantOutOfStock =
    isBuyNowListing(listing) && (!activeVariant || activeVariant.stock < 1);

  const handleBundleAction = () => {
    const serviceCartItem = buildBundledServiceCartItem({
      primaryListing: listing,
      offering,
      slot: selectedSlot,
      serviceArea: selectedArea,
    });

    if (isBuyAndBook && isBuyNowListing(listing)) {
      if (!activeVariant || activeVariant.stock < 1) {
        toast.error("Please select an in-stock variant before adding this bundle.");
        return;
      }
      const primaryRes = addItem(listing, activeVariant, 1);
      if (!primaryRes.ok) {
        toast.error(
          `Maximum available stock (${activeVariant.stock}) for this item is already in your cart.`,
        );
        return;
      }
      addBundledServiceItem(serviceCartItem);
      toast.success(
        `Added ${listing.name} + ${offering.serviceListing.name} (${selectedSlot}). Saved ${offering.discountPercent}% on setup!`,
      );
      openDrawer();
      return;
    }

    addBundledServiceItem(serviceCartItem);
    toast.success(
      `Certified inspection slot (${selectedSlot} · ${selectedArea}) added at ${offering.discountPercent}% bundle savings!`,
    );
    openDrawer();
  };

  return (
    <section
      aria-labelledby={`bundle-heading-${offering.bundleId}`}
      className={`mt-5 rounded-2xl border p-4 sm:p-5 ${
        isBuyAndBook
          ? "border-indigo-200 bg-indigo-50/70"
          : "border-emerald-200 bg-emerald-50/70"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
            isBuyAndBook
              ? "bg-indigo-900 text-white"
              : "bg-emerald-900 text-white"
          }`}
        >
          <HiOutlineSparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {offering.badgeLabel}
        </span>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-900 ring-1 ring-slate-200">
          Save {offering.discountPercent}% ({formatPrice(offering.savingsUsd)} off)
        </span>
      </div>

      <h2
        id={`bundle-heading-${offering.bundleId}`}
        className="mt-2.5 text-base font-bold text-slate-900"
      >
        {offering.title}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-700">
        {offering.subtitle}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-semibold text-slate-900">
            <HiOutlineCheckBadge
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="truncate">{offering.serviceListing.name}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Verified partner:{" "}
            <strong className="font-semibold text-slate-800">
              {offering.serviceListing.seller?.storeName || "Certified Partner"}
            </strong>
            {offering.serviceListing.durationMinutes
              ? ` · ${offering.serviceListing.durationMinutes} min · $0 service shipping`
              : " · $0 service shipping"}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] text-slate-500 line-through">
            {formatPrice(offering.originalServicePriceUsd)}
          </p>
          <p className="text-sm font-bold text-slate-900">
            +{formatPrice(offering.bundledServicePriceUsd)}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`bundle-area-${offering.bundleId}`}
            className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700"
          >
            Service Sub-City
          </label>
          <select
            id={`bundle-area-${offering.bundleId}`}
            value={selectedArea}
            onChange={(event) => setSelectedArea(event.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor={`bundle-slot-${offering.bundleId}`}
            className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700"
          >
            Appointment Slot
          </label>
          <select
            id={`bundle-slot-${offering.bundleId}`}
            value={selectedSlot}
            onChange={(event) => setSelectedSlot(event.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        disabled={variantOutOfStock}
        onClick={handleBundleAction}
        className={`mt-3.5 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-bold uppercase tracking-wide text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
          isBuyAndBook
            ? "bg-indigo-950 hover:bg-indigo-900"
            : "bg-emerald-900 hover:bg-emerald-800"
        }`}
      >
        {isBuyAndBook ? (
          <>
            <HiOutlineCalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>
              Buy + Book Together · {formatPrice(quoteTotals.bundledTotalUsd)}
            </span>
          </>
        ) : (
          <>
            <HiOutlineShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              Add Certified Inspection ({formatPrice(offering.bundledServicePriceUsd)})
            </span>
          </>
        )}
      </button>

      {!isBuyAndBook && (
        <p className="mt-2 text-center text-[11px] text-slate-700">
          Settling a negotiated car offer in chat? You can also toggle this inspection directly on the Escrow Checkout screen.
        </p>
      )}
    </section>
  );
}

/**
 * Contextual cross-flow bundle upsell card pairing goods with certified setup slots
 * or contact-seller vehicles with certified pre-purchase mechanic inspections.
 */
export default function CrossFlowBundlePanel({
  listing,
  activeVariant = null,
  primaryPriceUsd,
}: CrossFlowBundlePanelProps) {
  const { publishedProducts } = useProducts();

  const offerings = useMemo(
    () => resolveCrossFlowBundles(listing, publishedProducts),
    [listing, publishedProducts],
  );

  if (offerings.length === 0) return null;

  return (
    <div className="space-y-4">
      {offerings.map((offering) => (
        <BundleOfferingCard
          key={offering.bundleId}
          listing={listing}
          activeVariant={activeVariant}
          primaryPriceUsd={primaryPriceUsd}
          offering={offering}
        />
      ))}
    </div>
  );
}
