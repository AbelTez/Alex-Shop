import { useMemo, useState } from "react";
import { FaStar } from "react-icons/fa";
import { HiOutlineHeart, HiHeart, HiOutlineShoppingBag } from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useWishlist } from "../../context/wishlistContext";
import { useModalBehavior } from "../../hooks/useModalBehavior";
import {
  findVariant,
  getDefaultVariant,
  getProductColors,
  getProductDisplayImages,
  getProductPriceRange,
  getProductSizes,
  getProductTotalStock,
  getStockStatus,
} from "../../utils/productHelpers";

function QuickViewContent({ product, initialColor, onClose }) {
  const defaultVariant = getDefaultVariant(product);
  const colors = useMemo(() => getProductColors(product), [product]);

  const startingColor = colors.some((c) => c.color === initialColor)
    ? initialColor
    : defaultVariant?.color || "";

  const [selectedColor, setSelectedColor] = useState(startingColor);

  const sizes = useMemo(
    () => getProductSizes(product, selectedColor),
    [product, selectedColor],
  );
  const startingSize =
    sizes.find((s) => s.inStock)?.size || sizes[0]?.size || "";

  const [selectedSize, setSelectedSize] = useState(startingSize);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [quantity, setQuantity] = useState(1);

  const { addItem, openDrawer } = useCart();
  const { formatPrice } = useMarketplace();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const wishlisted = isInWishlist(product._id);

  const activeVariant = useMemo(
    () => findVariant(product, selectedColor, selectedSize),
    [product, selectedColor, selectedSize],
  );
  const galleryImages = useMemo(
    () => getProductDisplayImages(product, selectedColor),
    [product, selectedColor],
  );

  const activeImage =
    galleryImages.find((img) => img.url === selectedImageUrl) ||
    galleryImages[0];

  const { price, originalPrice, discountPercent } = getProductPriceRange(
    product,
    activeVariant,
  );
  const activeStock = activeVariant
    ? activeVariant.stock
    : getProductTotalStock(product, selectedColor);
  const stockMeta = getStockStatus(activeStock);

  const handleColorChange = (color) => {
    setSelectedColor(color);
    setSelectedImageUrl("");
    const nextSizes = getProductSizes(product, color);
    const currentStillValid = nextSizes.some(
      (s) => s.size === selectedSize && s.inStock,
    );

    let nextSize = selectedSize;
    if (!currentStillValid) {
      nextSize =
        nextSizes.find((s) => s.inStock)?.size || nextSizes[0]?.size || "";
      setSelectedSize(nextSize);
    }

    const nextVariant = findVariant(product, color, nextSize);
    const nextMax = Math.max(1, nextVariant?.stock ?? 1);
    setQuantity((prev) => Math.max(1, Math.min(prev, nextMax)));
  };

  const handleSizeChange = (size) => {
    setSelectedSize(size);
    const nextVariant = findVariant(product, selectedColor, size);
    const nextMax = Math.max(1, nextVariant?.stock ?? 1);
    setQuantity((prev) => Math.max(1, Math.min(prev, nextMax)));
  };

  const handleAddToCart = () => {
    if (!activeVariant || activeVariant.stock < 1) {
      toast.error("Selected variant is currently out of stock.");
      return;
    }

    const result = addItem(product, activeVariant, quantity);
    if (!result.ok) {
      toast.error(
        `Maximum available stock (${activeVariant.stock}) is already in your cart.`,
      );
      return;
    }

    if (result.clamped) {
      toast.info(
        `Added ${result.addedQuantity} to reach max stock (${activeVariant.stock}).`,
      );
    } else {
      toast.success(
        `${product.name} (${selectedColor}, ${selectedSize}) added to cart!`,
      );
    }
    onClose();
    openDrawer();
  };

  const handleWishlist = () => {
    const { added } = toggleWishlist(product, {
      preferredColor: selectedColor,
      preferredSize: selectedSize,
    });
    toast.success(added ? "Added to wishlist!" : "Removed from wishlist!");
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Left Image Column */}
      <div>
        <div className="relative overflow-hidden rounded-2xl bg-gray-100">
          <img
            loading="lazy"
            decoding="async"
            src={activeImage?.url}
            alt={activeImage?.altText || product.name}
            className="h-80 w-full object-cover sm:h-96"
          />
          {discountPercent > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-black px-2.5 py-1 text-xs font-semibold text-white">
              -{discountPercent}%
            </span>
          )}
        </div>

        {galleryImages.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {galleryImages.map((img, index) => (
              <button
                type="button"
                key={`${img.url}-${index}`}
                onClick={() => setSelectedImageUrl(img.url)}
                aria-label={`View image ${index + 1}`}
                className={`overflow-hidden rounded-xl border ${
                  activeImage?.url === img.url
                    ? "border-black"
                    : "border-gray-200"
                }`}
              >
                <img
                  loading="lazy"
                  decoding="async"
                  src={img.url}
                  alt={img.altText || `${product.name} ${index + 1}`}
                  className="h-14 w-14 object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right Details Column */}
      <div className="flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pr-8">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gray-500">
              {product.brand}
            </p>
            {product.numReviews > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                <FaStar className="h-3.5 w-3.5 text-amber-400" />
                {Number(product.rating).toFixed(1)} ({product.numReviews})
              </span>
            )}
          </div>

          <h2
            id="quick-view-title"
            className="mt-2 text-2xl font-bold text-gray-900"
          >
            {product.name}
          </h2>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="text-2xl font-bold text-black">
              {formatPrice(price, product.currency || "USD")}
            </span>
            {originalPrice && originalPrice > price && (
              <span className="text-sm text-gray-400 line-through">
                {formatPrice(originalPrice, product.currency || "USD")}
              </span>
            )}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stockMeta.toneClass}`}
            >
              {stockMeta.label}
            </span>
          </div>

          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-gray-600">
            {product.description}
          </p>

          {/* Colors */}
          <div className="mt-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
              Color:{" "}
              <span className="font-normal text-gray-500">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {colors.map(({ color, colorHex }) => (
                <button
                  type="button"
                  key={color}
                  aria-label={`Select ${color} color`}
                  onClick={() => handleColorChange(color)}
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    selectedColor === color
                      ? "border-black ring-2 ring-black ring-offset-1"
                      : "border-gray-300"
                  }`}
                  style={{ backgroundColor: colorHex }}
                />
              ))}
            </div>
          </div>

          {/* Sizes */}
          <div className="mt-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
              Size:{" "}
              <span className="font-normal text-gray-500">{selectedSize}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {sizes.map(({ size, inStock }) => (
                <button
                  type="button"
                  key={size}
                  onClick={() => handleSizeChange(size)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedSize === size
                      ? inStock
                        ? "border-black bg-black text-white"
                        : "border-red-500 bg-red-50 text-red-700"
                      : inStock
                        ? "border-gray-300 text-gray-800 hover:border-black"
                        : "border-dashed border-gray-200 text-gray-400 line-through"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity */}
          {activeStock > 0 && (
            <div className="mt-5 flex items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                Qty
              </span>
              <div className="flex items-center rounded-lg border border-gray-300">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 text-sm hover:bg-gray-100 disabled:opacity-40"
                >
                  -
                </button>
                <span className="px-3 text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= activeStock}
                  onClick={() =>
                    setQuantity((q) => Math.min(activeStock, q + 1))
                  }
                  className="px-3 py-1.5 text-sm hover:bg-gray-100 disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!activeVariant || activeStock <= 0}
              onClick={handleAddToCart}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <HiOutlineShoppingBag className="h-4 w-4" />
              {activeStock > 0 ? "Add to Cart" : "Out of Stock"}
            </button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-label={
                wishlisted ? "Remove from wishlist" : "Add to wishlist"
              }
              className={`rounded-xl border px-4 py-3 transition ${
                wishlisted
                  ? "border-black bg-black text-white"
                  : "border-gray-300 text-gray-800 hover:border-black"
              }`}
            >
              {wishlisted ? (
                <HiHeart className="h-4 w-4" />
              ) : (
                <HiOutlineHeart className="h-4 w-4" />
              )}
            </button>
          </div>

          <Link
            to={`/product/${product._id}`}
            onClick={onClose}
            className="block text-center text-xs font-semibold text-gray-600 underline underline-offset-4 hover:text-black"
          >
            {activeStock === 0
              ? "View Full Details for Restock Alert"
              : "View Full Product Details"}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function QuickViewModal({
  product,
  initialColor = "",
  onClose,
}) {
  const dialogRef = useModalBehavior({
    isOpen: Boolean(product),
    onClose,
  });

  if (!product) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-black"
        >
          <IoMdClose className="h-5 w-5" />
        </button>

        <QuickViewContent
          key={`${product._id}-${initialColor}`}
          product={product}
          initialColor={initialColor}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
