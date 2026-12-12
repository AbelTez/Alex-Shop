import { useMemo, useState } from "react";
import { FaStar } from "react-icons/fa";
import { FiEye } from "react-icons/fi";
import {
  HiHeart,
  HiOutlineHeart,
  HiOutlineMapPin,
  HiOutlineScale,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useMarketplace } from "../../context/marketplaceContext";
import { useWishlist } from "../../context/wishlistContext";
import { formatListingLocation } from "../../data/locations";
import { isBookingListing, isBuyNowListing, isContactSellerListing } from "../../types/listing";
import { isBoostCurrentlyActive } from "../../data/monetization";
import {
  getDefaultVariant,
  getFulfillmentMeta,
  getListingColors,
  getListingDisplayImages,
  getListingPriceRange,
  getListingTotalStock,
} from "../../utils/listingHelpers";

export default function ProductCard({
  item,
  onQuickView,
  isPromotedSlot = false,
}) {
  const productId = item._id || item.id;
  const buyNow = isBuyNowListing(item);
  const flowMeta = getFulfillmentMeta(item.fulfillmentType || "buy_now");
  const defaultVariant = getDefaultVariant(item);
  const colors = useMemo(() => getListingColors(item), [item]);
  const [previewColor, setPreviewColor] = useState(
    defaultVariant?.color || colors[0]?.color || "",
  );

  const activeColor = colors.some((c) => c.color === previewColor)
    ? previewColor
    : defaultVariant?.color || "";

  const previewVariant = useMemo(
    () =>
      item.variants?.find((v) => v.color === activeColor && v.stock > 0) ||
      item.variants?.find((v) => v.color === activeColor) ||
      defaultVariant,
    [item.variants, activeColor, defaultVariant],
  );

  const images = useMemo(
    () => getListingDisplayImages(item, activeColor),
    [item, activeColor],
  );
  const { price, originalPrice, discountPercent } = getListingPriceRange(
    item,
    previewVariant,
  );
  const totalStock = useMemo(() => getListingTotalStock(item), [item]);

  const { isInWishlist, toggleWishlist } = useWishlist();
  const { formatPrice, isInCompare, toggleCompare, optimizeMediaUrl } =
    useMarketplace();
  const wishlisted = isInWishlist(productId);
  const comparing = isInCompare(productId);
  const locationLabel = formatListingLocation(item.location);
  const hasActiveBoost = isBoostCurrentlyActive(item.activeBoost);
  const showPromotedStyle = isPromotedSlot || hasActiveBoost;
  const cardBorderClass =
    item.activeBoost?.tier === "vip_spotlight" && showPromotedStyle
      ? "border-amber-300 bg-amber-50/20 ring-1 ring-amber-200/80"
      : showPromotedStyle
        ? "border-slate-300 bg-slate-50/35 ring-1 ring-slate-200/80"
        : "border-gray-100 bg-white";

  const handleWishlistClick = () => {
    const { added } = toggleWishlist(item, { preferredColor: activeColor });
    toast.success(
      added
        ? `${item.name} added to wishlist!`
        : `${item.name} removed from wishlist.`,
    );
  };

  return (
    <article
      data-slot={isPromotedSlot ? "promoted" : "organic"}
      className={`group flex flex-col rounded-2xl border p-3.5 transition-shadow duration-300 hover:shadow-lg ${cardBorderClass}`}
    >
      {/* Image Frame */}
      <div className="relative mb-3.5 h-60 w-full overflow-hidden rounded-xl bg-gray-100">
        <Link
          to={`/product/${productId}`}
          data-grid-card-link="true"
          aria-label={`View ${item.name}`}
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          <img
            loading="lazy"
            decoding="async"
            width={360}
            height={240}
            src={optimizeMediaUrl(images[0]?.url)}
            alt={images[0]?.altText || item.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Corner Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1.5">
          {showPromotedStyle && (
            <span className="w-fit rounded-full border border-amber-300/90 bg-amber-100/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950">
              {item.activeBoost?.label || "Promoted"}
            </span>
          )}
          {item.fulfillmentType && item.fulfillmentType !== "buy_now" && (
            <span
              className={`w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${flowMeta.toneClass}`}
            >
              {flowMeta.shortLabel}
            </span>
          )}
          {discountPercent > 0 && (
            <span className="w-fit rounded-full bg-black px-2.5 py-0.5 text-[11px] font-semibold text-white">
              -{discountPercent}%
            </span>
          )}
          {buyNow && totalStock === 0 && (
            <span className="w-fit rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Sold Out
            </span>
          )}
          {buyNow && totalStock > 0 && totalStock <= 5 && (
            <span className="w-fit rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Low Stock
            </span>
          )}
        </div>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlistClick}
          aria-pressed={wishlisted}
          aria-label={
            wishlisted
              ? `Remove ${item.name} from wishlist`
              : `Add ${item.name} to wishlist`
          }
          className={`absolute right-2.5 top-2.5 rounded-full p-2 shadow-sm backdrop-blur transition ${
            wishlisted
              ? "bg-black text-white"
              : "bg-white/90 text-gray-700 hover:bg-white hover:text-black"
          }`}
        >
          {wishlisted ? (
            <HiHeart className="h-4 w-4" />
          ) : (
            <HiOutlineHeart className="h-4 w-4" />
          )}
        </button>

        {/* Quick View Trigger */}
        {buyNow && onQuickView ? (
          <button
            type="button"
            onClick={() => onQuickView(item, activeColor)}
            aria-label={`Quick view ${item.name}`}
            className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-white/95 py-2 text-xs font-semibold uppercase tracking-wide text-gray-900 shadow-sm backdrop-blur transition duration-200 hover:bg-black hover:text-white focus:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <FiEye className="h-3.5 w-3.5" />
            Quick View
          </button>
        ) : (
          <Link
            to={`/product/${productId}`}
            className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-white/95 py-2 text-xs font-semibold uppercase tracking-wide text-gray-900 shadow-sm backdrop-blur transition duration-200 hover:bg-black hover:text-white focus:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            View Details
          </Link>
        )}
      </div>

      {/* Swatches */}
      {colors.length > 0 && (
        <div className="mb-2 flex items-center gap-1.5">
          {colors.map(({ color, colorHex }) => (
            // The visible dot stays 16px; the button is padded out to a 24px
            // hit area so it meets the WCAG 2.2 target-size minimum.
            <button
              type="button"
              key={color}
              aria-label={`Preview ${item.name} in ${color}`}
              title={color}
              onClick={() => setPreviewColor(color)}
              className="grid h-6 w-6 place-items-center rounded-full transition hover:scale-110"
            >
              <span
                aria-hidden="true"
                className={`block h-4 w-4 rounded-full border ${
                  activeColor === color
                    ? "border-black ring-1 ring-black ring-offset-1"
                    : "border-gray-300"
                }`}
                style={{ backgroundColor: colorHex }}
              />
            </button>
          ))}
        </div>
      )}

      {/* Brand + Rating */}
      <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
        <span className="truncate font-semibold uppercase tracking-wider">
          {item.brand}
        </span>
        {item.numReviews > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 text-gray-700">
            <FaStar className="h-3 w-3 text-amber-400" />
            <span className="font-semibold">
              {Number(item.rating).toFixed(1)}
            </span>
            <span className="text-gray-500">({item.numReviews})</span>
          </span>
        )}
      </div>

      {/* Title */}
      <Link
        to={`/product/${productId}`}
        className="mt-1 truncate text-sm font-semibold text-gray-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
      >
        {item.name}
      </Link>

      {/* Location Tag */}
      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-gray-500">
        <HiOutlineMapPin className="h-3 w-3 shrink-0 text-gray-400" />
        <span className="truncate">{locationLabel}</span>
        {isContactSellerListing(item) && item.isNegotiable && (
          <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            Negotiable
          </span>
        )}
      </p>

      {/* Price & Compare Trigger */}
      <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        <div className="flex items-baseline gap-1.5">
          <p className="font-bold tracking-tight text-gray-900">
            {formatPrice(price, item.currency || "USD")}
            {isBookingListing(item) && item.pricingModel === "hourly" ? "/hr" : ""}
          </p>
          {originalPrice && originalPrice > price && (
            <p className="text-xs text-gray-500 line-through">
              {formatPrice(originalPrice, item.currency || "USD")}
            </p>
          )}
        </div>

        {!isBookingListing(item) && (
          <button
            type="button"
            onClick={() => toggleCompare(item)}
            aria-pressed={comparing}
            aria-label={
              comparing
                ? `Remove ${item.name} from compare`
                : `Add ${item.name} to compare`
            }
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              comparing
                ? "bg-slate-900 text-white"
                : "border border-gray-200 text-gray-600 hover:border-black hover:text-black"
            }`}
          >
            <HiOutlineScale className="h-3 w-3" />
            {comparing ? "Compared" : "Compare"}
          </button>
        )}
      </div>
    </article>
  );
}
