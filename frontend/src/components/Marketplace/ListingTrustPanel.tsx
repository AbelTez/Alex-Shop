import { useMemo, useState } from "react";
import {
  HiOutlineCalendarDays,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckBadge,
  HiOutlineChevronDown,
  HiOutlineClock,
  HiOutlineFlag,
  HiOutlineInformationCircle,
  HiOutlineMapPin,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { useProducts } from "../../context/productContext.ts";
import { TRUST_BADGE_LEGEND } from "../../data/chatSeeds.ts";
import { SEED_LISTINGS } from "../../data/listings.ts";
import { formatListingLocation } from "../../data/locations.ts";
import { SEED_SELLERS } from "../../data/sellers.ts";
import { useChatMutations } from "../../hooks/queries/useChatQueries.ts";
import type { FulfillmentType, Listing } from "../../types/listing.ts";
import {
  getListingDisplayImages,
  getListingPriceRange,
} from "../../utils/listingHelpers.ts";
import ListingChatDrawer from "../Chat/ListingChatDrawer.tsx";
import ReportListingModal from "./ReportListingModal.tsx";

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
      "Escrow payment held until delivery or 30-day easy return window.",
      "Track fulfillment status, escrow release, or open a dispute in My Orders.",
    ],
  },
  contact_seller: {
    heading: "Direct Deal & Local Inspection Safety",
    toneClass: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
    bullets: [
      "Inspect ownership documents and item condition in person before releasing escrow.",
      "Meet at verified public locations in Addis Ababa or regional centers.",
      "Never transfer prepayments outside Rabbit Chat & Pay Agreed Price Escrow.",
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
 * Per-fulfillmentType trust & seller verification panel displayed on listing details:
 * includes expandable Verified Badge Legend, Member Since, Response Time,
 * Other Listings from the Store, Live Chat launcher, and Report Listing trigger.
 */
export default function ListingTrustPanel({ listing }: { listing: Listing }) {
  const { user } = useAuth();
  const { publishedProducts } = useProducts();
  const { formatPrice, formatDate, locale, t } = useMarketplace();
  const { openThreadMutation } = useChatMutations();

  const [legendOpen, setLegendOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const trust = TRUST_CONTENT_BY_FLOW[listing.fulfillmentType || "buy_now"];
  const seller = listing.seller;
  const fullSeller = useMemo(
    () => SEED_SELLERS.find((s) => s._id === listing.sellerId),
    [listing.sellerId],
  );

  const memberSince = useMemo(() => {
    const raw = fullSeller?.joinedAt;
    if (!raw) return null;
    return locale === "am"
      ? formatDate(raw)
      : new Date(raw).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        });
  }, [fullSeller, locale, formatDate]);

  const otherSellerListings = useMemo(() => {
    const sourceCatalog =
      publishedProducts && publishedProducts.length > 0
        ? publishedProducts
        : SEED_LISTINGS;
    return sourceCatalog
      .filter(
        (item) =>
          item.sellerId === listing.sellerId &&
          item._id !== listing._id &&
          item.status === "published",
      )
      .slice(0, 2);
  }, [publishedProducts, listing.sellerId, listing._id]);

  const handleOpenChat = async () => {
    try {
      const thread = await openThreadMutation.mutateAsync({
        listingId: listing._id,
        buyerName: user?.name || "Marketplace Buyer",
        buyerEmail: user?.email || "guest@example.com",
      });
      setActiveThreadId(thread._id);
    } catch (err) {
      toast.error((err as Error).message || "Could not open chat thread.");
    }
  };

  return (
    <>
      <aside
        aria-label="Seller and marketplace trust details"
        className={`mt-6 rounded-2xl border p-5 ${trust.toneClass}`}
      >
        {/* Seller Identity Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              {seller?.slug ? (
                <Link
                  to={`/store/${seller.slug}`}
                  className="text-sm font-bold text-slate-900 underline-offset-4 hover:underline"
                >
                  {seller.storeName}
                </Link>
              ) : (
                <span className="text-sm font-bold text-slate-900">
                  {seller?.storeName || listing.brand || t("trust.verifiedSeller")}
                </span>
              )}
              {seller?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-2xs">
                  <HiOutlineCheckBadge className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
              <button
                type="button"
                aria-expanded={legendOpen}
                onClick={() => setLegendOpen((v) => !v)}
                className="inline-flex items-center gap-0.5 rounded-full border border-black/15 bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-white"
              >
                <HiOutlineInformationCircle className="h-3 w-3" />
                {t("trust.legendBtn")}
                <HiOutlineChevronDown
                  className={`h-3 w-3 transition-transform ${
                    legendOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs opacity-85">
              <span className="inline-flex items-center gap-1">
                <HiOutlineMapPin className="h-3.5 w-3.5" />
                {formatListingLocation(listing.location)}
              </span>
              {(seller?.responseTime || fullSeller?.responseTime) && (
                <span className="inline-flex items-center gap-1">
                  <HiOutlineClock className="h-3.5 w-3.5" />
                  {seller?.responseTime || fullSeller?.responseTime}
                </span>
              )}
              {memberSince && (
                <span className="inline-flex items-center gap-1">
                  <HiOutlineCalendarDays className="h-3.5 w-3.5" />
                  Member since {memberSince}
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

        {/* Expandable Trust Badge Legend */}
        {legendOpen && (
          <div className="mt-3 grid gap-2.5 rounded-xl border border-black/10 bg-white/95 p-3.5 text-xs text-slate-700 sm:grid-cols-3">
            {TRUST_BADGE_LEGEND.map((item) => (
              <div key={item.id}>
                <p className="font-bold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {item.summary}
                </p>
                <ul className="mt-1.5 space-y-1 text-[10px] text-slate-500">
                  {item.guarantees.map((g) => (
                    <li key={g}>• {g}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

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

        {/* Other Listings From Seller */}
        {otherSellerListings.length > 0 && (
          <div className="mt-4 border-t border-black/10 pt-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-80">
              More from {seller?.storeName || "this seller"}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {otherSellerListings.map((sibling) => {
                const thumb = getListingDisplayImages(sibling)[0];
                const { price } = getListingPriceRange(sibling);
                return (
                  <Link
                    key={sibling._id}
                    to={`/product/${sibling._id}`}
                    className="flex items-center gap-2.5 rounded-xl bg-white/85 p-2 text-xs shadow-2xs transition hover:bg-white"
                  >
                    <img
                      src={thumb?.url}
                      alt={sibling.name}
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {sibling.name}
                      </p>
                      <p className="font-bold text-slate-700">
                        {formatPrice(price, sibling.currency || "USD")}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Chat & Report Footer Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-3">
          <button
            type="button"
            disabled={openThreadMutation.isPending}
            onClick={() => void handleOpenChat()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-50"
          >
            <HiOutlineChatBubbleLeftRight className="h-4 w-4" />
            {openThreadMutation.isPending ? "Opening..." : t("trust.messageSeller")}
          </button>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 underline-offset-2 hover:text-red-700 hover:underline"
          >
            <HiOutlineFlag className="h-3.5 w-3.5" />
            {t("trust.reportListing")}
          </button>
        </div>
      </aside>

      <ListingChatDrawer
        threadId={activeThreadId}
        isOpen={Boolean(activeThreadId)}
        onClose={() => setActiveThreadId(null)}
      />

      <ReportListingModal
        listing={listing}
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}
