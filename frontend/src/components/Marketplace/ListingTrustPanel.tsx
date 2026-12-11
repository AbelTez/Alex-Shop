import {
  HiOutlineCalendarDays,
  HiOutlineCheckBadge,
  HiOutlineClock,
  HiOutlineMapPin,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { formatListingLocation } from "../../data/locations.ts";
import type { FulfillmentType, Listing } from "../../types/listing.ts";

interface TrustContent {
  heading: string;
  toneClass: string;
  bullets: string[];
}

const TRUST_CONTENT_BY_FLOW: Record<FulfillmentType, TrustContent> = {
  buy_now: {
    heading: "Marketplace Buyer Protection",
    toneClass: "border-slate-200 bg-slate-50 text-slate-800",
    bullets: [
      "Live variant SKU inventory verified before checkout capture.",
      "Escrow payment held until dispatch or 30-day easy return window.",
      "Track fulfillment status and downloadable invoice from My Orders.",
    ],
  },
  contact_seller: {
    heading: "Direct Deal & Local Inspection Safety",
    toneClass: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
    bullets: [
      "Inspect ownership documents and item condition in person before paying.",
      "Meet at verified public locations in Addis Ababa or regional centers.",
      "Never transfer prepayments outside the official Rabbit offer handoff.",
    ],
  },
  booking: {
    heading: "Verified Service Provider Guarantee",
    toneClass: "border-blue-200 bg-blue-50/70 text-blue-950",
    bullets: [
      "Upfront hourly or fixed rate locked upon booking confirmation.",
      "Direct coverage across listed sub-cities with transparent arrival window.",
      "Free rescheduling up to 4 hours before the reserved appointment slot.",
    ],
  },
};

/**
 * Per-fulfillmentType trust & seller verification panel displayed on listing details.
 */
export default function ListingTrustPanel({ listing }: { listing: Listing }) {
  const trust = TRUST_CONTENT_BY_FLOW[listing.fulfillmentType || "buy_now"];
  const seller = listing.seller;

  return (
    <aside
      aria-label="Seller and marketplace trust details"
      className={`mt-6 rounded-2xl border p-5 ${trust.toneClass}`}
    >
      {/* Seller Identity Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3.5">
        <div>
          <div className="flex items-center gap-1.5">
            {seller?.slug ? (
              <Link
                to={`/store/${seller.slug}`}
                className="text-sm font-bold text-slate-900 underline-offset-4 hover:underline"
              >
                {seller.storeName}
              </Link>
            ) : (
              <span className="text-sm font-bold text-slate-900">
                {seller?.storeName || listing.brand || "Verified Seller"}
              </span>
            )}
            {seller?.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-2xs">
                <HiOutlineCheckBadge className="h-3.5 w-3.5" />
                Verified
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs opacity-80">
            <span className="inline-flex items-center gap-1">
              <HiOutlineMapPin className="h-3.5 w-3.5" />
              {formatListingLocation(listing.location)}
            </span>
            {seller?.responseTime && (
              <span className="inline-flex items-center gap-1">
                <HiOutlineClock className="h-3.5 w-3.5" />
                {seller.responseTime}
              </span>
            )}
          </div>
        </div>

        {seller?.rating && (
          <div className="rounded-xl bg-white/80 px-3 py-1.5 text-right shadow-2xs">
            <p className="text-xs font-bold text-slate-900">
              ★ {seller.rating.toFixed(1)} Seller
            </p>
            <p className="text-[10px] text-slate-500">Marketplace rating</p>
          </div>
        )}
      </div>

      {/* Flow-Specific Trust Guarantees */}
      <div className="mt-3.5">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
          {listing.fulfillmentType === "booking" ? (
            <HiOutlineCalendarDays className="h-4 w-4" />
          ) : (
            <HiOutlineShieldCheck className="h-4 w-4" />
          )}
          {trust.heading}
        </p>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed opacity-90">
          {trust.bullets.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <span aria-hidden="true">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
