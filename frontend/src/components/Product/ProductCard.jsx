import { useMemo, useState } from "react";
import { FaStar } from "react-icons/fa";
import { FiEye } from "react-icons/fi";
import { HiHeart, HiOutlineHeart } from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useWishlist } from "../../context/wishlistContext";
import {
  getDefaultVariant,
  getProductColors,
  getProductDisplayImages,
  getProductPriceRange,
  getProductTotalStock,
} from "../../utils/productHelpers";

export default function ProductCard({ item, onQuickView }) {
  const productId = item._id || item.id;
  const defaultVariant = getDefaultVariant(item);
  const colors = useMemo(() => getProductColors(item), [item]);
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
    () => getProductDisplayImages(item, activeColor),
    [item, activeColor],
  );
  const { price, originalPrice, discountPercent } = getProductPriceRange(
    item,
    previewVariant,
  );
  const totalStock = useMemo(() => getProductTotalStock(item), [item]);

  const { isInWishlist, toggleWishlist } = useWishlist();
  const wishlisted = isInWishlist(productId);

  const handleWishlistClick = () => {
    const { added } = toggleWishlist(item, { preferredColor: activeColor });
    toast.success(
      added
        ? `${item.name} added to wishlist!`
        : `${item.name} removed from wishlist.`,
    );
  };

  return (
    <article className="group flex flex-col rounded-2xl border border-gray-100 bg-white p-3.5 transition-shadow duration-300 hover:shadow-lg">
      {/* Image Frame */}
      <div className="relative mb-3.5 h-60 w-full overflow-hidden rounded-xl bg-gray-100">
        <Link
          to={`/product/${productId}`}
          aria-label={`View ${item.name}`}
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          <img
            loading="lazy"
            decoding="async"
            src={images[0]?.url}
            alt={images[0]?.altText || item.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Corner Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1.5">
          {discountPercent > 0 && (
            <span className="w-fit rounded-full bg-black px-2.5 py-0.5 text-[11px] font-semibold text-white">
              -{discountPercent}%
            </span>
          )}
          {totalStock === 0 && (
            <span className="w-fit rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Sold Out
            </span>
          )}
          {totalStock > 0 && totalStock <= 5 && (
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
        <button
          type="button"
          onClick={() => onQuickView(item, activeColor)}
          aria-label={`Quick view ${item.name}`}
          className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-white/95 py-2 text-xs font-semibold uppercase tracking-wide text-gray-900 shadow-sm backdrop-blur transition duration-200 hover:bg-black hover:text-white focus:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        >
          <FiEye className="h-3.5 w-3.5" />
          Quick View
        </button>
      </div>

      {/* Swatches */}
      {colors.length > 0 && (
        <div className="mb-2 flex items-center gap-1.5">
          {colors.map(({ color, colorHex }) => (
            <button
              type="button"
              key={color}
              aria-label={`Preview ${item.name} in ${color}`}
              title={color}
              onClick={() => setPreviewColor(color)}
              className={`h-4 w-4 rounded-full border transition ${
                activeColor === color
                  ? "border-black ring-1 ring-black ring-offset-1"
                  : "border-gray-300 hover:scale-110"
              }`}
              style={{ backgroundColor: colorHex }}
            />
          ))}
        </div>
      )}

      {/* Brand + Rating */}
      <div className="flex items-center justify-between gap-2 text-xs text-gray-400">
        <span className="truncate font-semibold uppercase tracking-wider">
          {item.brand}
        </span>
        {item.numReviews > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 text-gray-700">
            <FaStar className="h-3 w-3 text-amber-400" />
            <span className="font-semibold">
              {Number(item.rating).toFixed(1)}
            </span>
            <span className="text-gray-400">({item.numReviews})</span>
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

      {/* Price */}
      <div className="mt-1.5 flex items-center gap-2 text-sm">
        <p className="font-bold tracking-tight text-gray-900">
          ${price.toFixed(2)}
        </p>
        {originalPrice && originalPrice > price && (
          <p className="text-xs text-gray-400 line-through">
            ${originalPrice.toFixed(2)}
          </p>
        )}
      </div>
    </article>
  );
}
