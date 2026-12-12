import { useMemo, useState } from "react";
import { HiOutlineHeart, HiOutlineShoppingBag } from "react-icons/hi2";
import { RiDeleteBin3Line } from "react-icons/ri";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import SavedSearchesPanel from "../components/Marketplace/SavedSearchesPanel";
import { useCart } from "../context/cartContext";
import { useWishlist } from "../context/wishlistContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import {
  findVariant,
  getDefaultVariant,
  getProductColors,
  getProductDisplayImages,
  getProductPriceRange,
  getProductSizes,
  getStockStatus,
} from "../utils/productHelpers";

function WishlistCard({ entry, onRemove, onMoveToCart }) {
  const { product } = entry;
  const defaultVariant = getDefaultVariant(product);
  const colors = useMemo(() => getProductColors(product), [product]);

  const initialColor = colors.some((c) => c.color === entry.preferredColor)
    ? entry.preferredColor
    : defaultVariant?.color || "";

  const [selectedColor, setSelectedColor] = useState(initialColor);
  const resolvedColor = colors.some((c) => c.color === selectedColor)
    ? selectedColor
    : defaultVariant?.color || "";

  const sizes = useMemo(
    () => getProductSizes(product, resolvedColor),
    [product, resolvedColor],
  );

  const initialSize = sizes.some(
    (s) => s.size === entry.preferredSize && s.inStock,
  )
    ? entry.preferredSize
    : sizes.find((s) => s.inStock)?.size || sizes[0]?.size || "";

  const [selectedSize, setSelectedSize] = useState(initialSize);
  const resolvedSize = sizes.some((s) => s.size === selectedSize)
    ? selectedSize
    : sizes.find((s) => s.inStock)?.size || sizes[0]?.size || "";

  const activeVariant = useMemo(
    () => findVariant(product, resolvedColor, resolvedSize),
    [product, resolvedColor, resolvedSize],
  );
  const images = useMemo(
    () => getProductDisplayImages(product, resolvedColor),
    [product, resolvedColor],
  );

  const { price, originalPrice } = getProductPriceRange(product, activeVariant);
  const activeStock = activeVariant?.stock ?? 0;
  const stockMeta = getStockStatus(activeStock);

  const handleColorChange = (color) => {
    setSelectedColor(color);
    const nextSizes = getProductSizes(product, color);
    const stillValid = nextSizes.some(
      (s) => s.size === resolvedSize && s.inStock,
    );
    if (!stillValid) {
      const nextBest =
        nextSizes.find((s) => s.inStock)?.size || nextSizes[0]?.size || "";
      setSelectedSize(nextBest);
    }
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div>
        <div className="relative mb-4 overflow-hidden rounded-xl bg-gray-100">
          <Link to={`/product/${product._id}`} className="block">
            <img
              loading="lazy"
              decoding="async"
              src={images[0]?.url}
              alt={images[0]?.altText || product.name}
              className="h-60 w-full object-cover transition duration-300 hover:scale-105"
            />
          </Link>

          <button
            type="button"
            onClick={() => onRemove(product._id, product.name)}
            aria-label={`Remove ${product.name} from wishlist`}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-gray-600 shadow transition hover:bg-red-50 hover:text-red-600"
          >
            <RiDeleteBin3Line className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          {product.brand}
        </p>

        <Link
          to={`/product/${product._id}`}
          className="mt-1 block truncate text-base font-semibold text-gray-900 hover:underline"
        >
          {product.name}
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-gray-900">
            ${price.toFixed(2)}
          </span>
          {originalPrice && originalPrice > price && (
            <span className="text-xs text-gray-400 line-through">
              ${originalPrice.toFixed(2)}
            </span>
          )}
          <span
            className={`ml-auto rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stockMeta.toneClass}`}
          >
            {stockMeta.status === "out"
              ? "Out of stock"
              : stockMeta.status === "low"
                ? `${activeStock} left`
                : "In stock"}
          </span>
        </div>

        {/* Color swatches */}
        {colors.length > 0 && (
          <div className="mt-4 flex items-center gap-2">
            <span className="text-xs text-gray-500">Color:</span>
            <div className="flex flex-wrap gap-1.5">
              {colors.map(({ color, colorHex }) => (
                <button
                  type="button"
                  key={color}
                  aria-label={`Select ${color} for ${product.name}`}
                  onClick={() => handleColorChange(color)}
                  className={`h-5 w-5 rounded-full border transition ${
                    resolvedColor === color
                      ? "border-black ring-2 ring-black ring-offset-1"
                      : "border-gray-300"
                  }`}
                  style={{ backgroundColor: colorHex }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Size selector */}
        {sizes.length > 0 && (
          <div className="mt-3">
            <label className="sr-only" htmlFor={`wishlist-size-${product._id}`}>
              Select size for {product.name}
            </label>
            <select
              id={`wishlist-size-${product._id}`}
              value={resolvedSize}
              onChange={(event) => setSelectedSize(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-800 focus:border-black focus:outline-none"
            >
              {sizes.map(({ size, inStock }) => (
                <option key={size} value={size}>
                  Size: {size} {!inStock ? "(Out of stock)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={!activeVariant || activeStock <= 0}
        onClick={() => onMoveToCart(product, activeVariant)}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <HiOutlineShoppingBag className="h-4 w-4" />
        {activeStock > 0 ? "Move to Cart" : "Out of Stock"}
      </button>
    </div>
  );
}

export default function Wishlist() {
  useDocumentMeta({
    title: "Wishlist",
    description:
      "Items you have saved at Rabbit Store.",
    noIndex: true,
  });

  const { items, wishlistCount, isLoading, removeFromWishlist, clearWishlist } =
    useWishlist();
  const { addItem, openDrawer } = useCart();

  const handleMoveToCart = (product, variant) => {
    if (!variant || variant.stock < 1) {
      toast.error("Selected variant is out of stock.");
      return;
    }

    const result = addItem(product, variant, 1);
    if (!result.ok) {
      toast.error(
        `Maximum available stock (${variant.stock}) is already in your cart.`,
      );
      return;
    }

    removeFromWishlist(product._id, product.name);
    toast.success(`Moved ${product.name} (${variant.color}, ${variant.size}) to cart!`);
    openDrawer();
  };

  return (
    <section className="mx-auto min-h-[65vh] max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-gray-900">
            My Wishlist
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {wishlistCount} {wishlistCount === 1 ? "saved item" : "saved items"}
          </p>
        </div>

        {wishlistCount > 0 && (
          <button
            type="button"
            onClick={() => {
              clearWishlist();
              toast.info("Wishlist cleared.");
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 transition hover:border-black hover:text-black"
          >
            Clear Wishlist
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={`wishlist-skeleton-${idx}`}
              className="animate-pulse rounded-2xl border border-gray-100 bg-white p-4"
            >
              <div className="mb-4 h-60 rounded-xl bg-gray-200" />
              <div className="mb-2 h-4 w-3/4 rounded bg-gray-200" />
              <div className="h-4 w-1/2 rounded bg-gray-200" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-gray-100 bg-gray-50 px-6 py-20 text-center">
          <div className="mb-4 rounded-full bg-white p-5 text-gray-400 shadow-xs">
            <HiOutlineHeart className="h-10 w-10" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">
            Your wishlist is empty
          </h2>
          <p className="mt-2 max-w-md text-sm text-gray-500">
            Save your favorite pieces as you browse so you can compare styles
            and move them to your cart anytime.
          </p>
          <Link
            to="/collections/all"
            className="mt-6 rounded-full bg-black px-7 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
          >
            Discover Collections
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((entry) =>
            entry.isUnavailable ? (
              <div
                key={entry.productId}
                className="flex flex-col justify-between rounded-2xl border border-red-200 bg-red-50/50 p-5"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                    Unavailable
                  </p>
                  <p className="mt-2 text-sm text-gray-700">
                    This saved item is no longer available in the store.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromWishlist(entry.productId)}
                  className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <RiDeleteBin3Line className="h-4 w-4" />
                  Remove
                </button>
              </div>
            ) : (
              <WishlistCard
                key={entry.productId}
                entry={entry}
                onRemove={(productId, name) => {
                  removeFromWishlist(productId, name);
                  toast.info(`${name} removed from wishlist.`);
                }}
                onMoveToCart={handleMoveToCart}
              />
            ),
          )}
        </div>
      )}

      <SavedSearchesPanel />
    </section>
  );
}
