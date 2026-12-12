import { useEffect, useMemo, useState } from "react";
import { FaRulerHorizontal, FaStar } from "react-icons/fa";
import { HiOutlineScale } from "react-icons/hi2";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useProducts } from "../../context/productContext";
import { useWishlist } from "../../context/wishlistContext";
import { getCategoryBreadcrumbs } from "../../data/taxonomy";
import { useListingByIdQuery } from "../../hooks/queries/useListingsQueries";
import { useDocumentMeta } from "../../hooks/useDocumentMeta";
import { isBookingListing, isBuyNowListing, isContactSellerListing } from "../../types/listing";
import { analytics } from "../../utils/analytics";
import { recordProductView } from "../../utils/recentlyViewedHelpers";
import {
  findVariant,
  getComplementaryListings,
  getDefaultVariant,
  getFulfillmentMeta,
  getListingColors,
  getListingDisplayImages,
  getListingGender,
  getListingMaterial,
  getListingPriceRange,
  getListingSizes,
  getListingTotalStock,
  getRelatedListingsFromList,
  getStockStatus,
  getVariants,
} from "../../utils/listingHelpers";
import ContactSellerPanel from "../Marketplace/ContactSellerPanel";
import CrossFlowBundlePanel from "../Marketplace/CrossFlowBundlePanel";
import ListingSpecsTable from "../Marketplace/ListingSpecsTable";
import ListingTrustPanel from "../Marketplace/ListingTrustPanel";
import ServiceBookingPanel from "../Marketplace/ServiceBookingPanel";
import StickyMobileActionBar from "../Marketplace/StickyMobileActionBar";
import BackInStockNotify from "./BackInStockNotify";
import CompleteTheLook from "./CompleteTheLook";
import ProductGallery from "./ProductGallery";
import ProductGrid from "./ProductGrid";
import ProductInfoAccordions from "./ProductInfoAccordions";
import ProductReviews from "./ProductReviews";
import RecentlyViewedSection from "./RecentlyViewedSection";
import SizeGuideModal from "./SizeGuideModal";

function ProductDetailsContent({
  product,
  similarProducts,
  complementaryProducts,
  showBreadcrumbs,
}) {
  const buyNow = isBuyNowListing(product);
  const contactSeller = isContactSellerListing(product);
  const bookingFlow = isBookingListing(product);
  const flowMeta = getFulfillmentMeta(product.fulfillmentType || "buy_now");
  const defaultVariant = getDefaultVariant(product);
  const [selectedColor, setSelectedColor] = useState(
    defaultVariant?.color || "",
  );
  const [selectedSize, setSelectedSize] = useState(defaultVariant?.size || "");
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const { addItem, openDrawer } = useCart();
  const { formatPrice, isInCompare, toggleCompare } = useMarketplace();
  const { isInWishlist: checkWishlist, toggleWishlist } = useWishlist();
  const isInWishlist = checkWishlist(product._id);
  const isComparing = isInCompare(product._id);

  const colors = useMemo(() => getListingColors(product), [product]);
  const sizes = useMemo(
    () => getListingSizes(product, selectedColor),
    [product, selectedColor],
  );
  const activeVariant = useMemo(
    () => findVariant(product, selectedColor, selectedSize),
    [product, selectedColor, selectedSize],
  );
  const galleryImages = useMemo(
    () => getListingDisplayImages(product, selectedColor),
    [product, selectedColor],
  );

  const { price, originalPrice, discountPercent } = getListingPriceRange(
    product,
    activeVariant,
  );
  const activeStock = activeVariant
    ? activeVariant.stock
    : getListingTotalStock(product, selectedColor);
  const stockMeta = getStockStatus(activeStock);

  const handleColorSelect = (color) => {
    setSelectedColor(color);

    const colorSizes = getListingSizes(product, color);
    const currentSizeExists = colorSizes.some(
      (item) => item.size === selectedSize,
    );
    const currentSizeInStock = colorSizes.some(
      (item) => item.size === selectedSize && item.inStock,
    );

    let resolvedSize = selectedSize;
    if (!currentSizeExists || !currentSizeInStock) {
      const firstAvailable = colorSizes.find((item) => item.inStock);
      resolvedSize = firstAvailable
        ? firstAvailable.size
        : colorSizes[0]?.size || "";
      setSelectedSize(resolvedSize);
    }

    const nextVariant = findVariant(product, color, resolvedSize);
    const nextMax = Math.max(1, nextVariant?.stock ?? 1);
    setQuantity((prev) => Math.max(1, Math.min(prev, nextMax)));
  };

  const handleSizeSelect = (size) => {
    setSelectedSize(size);
    const nextVariant = findVariant(product, selectedColor, size);
    const nextMax = Math.max(1, nextVariant?.stock ?? 1);
    setQuantity((prev) => Math.max(1, Math.min(prev, nextMax)));
  };

  const handleQuantityChange = (delta) => {
    setQuantity((prev) => {
      const maxStock = Math.max(1, activeStock);
      const next = prev + delta;
      if (next > maxStock || next < 1) return prev;
      return next;
    });
  };

  const handleAddToCart = () => {
    if (!selectedColor || !selectedSize) {
      toast.error("Please select a color and size.");
      return;
    }
    if (!activeVariant || activeVariant.stock < 1) {
      toast.error("Selected variant is currently out of stock.");
      return;
    }
    if (quantity < 1 || quantity > activeVariant.stock) {
      toast.error(`Only ${activeVariant.stock} available for this variant.`);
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
    openDrawer();
  };

  const handleWishlistToggle = () => {
    const { added } = toggleWishlist(product, {
      preferredColor: selectedColor,
      preferredSize: selectedSize,
    });
    toast.success(added ? "Added to wishlist!" : "Removed from wishlist!");
  };

  const listingGender = getListingGender(product);
  const categoryBreadcrumbs = useMemo(
    () => getCategoryBreadcrumbs(product.categoryId || product.category || ""),
    [product.categoryId, product.category],
  );

  const handleScrollToPrimaryAction = () => {
    const target = document.getElementById("listing-primary-action");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <div
      className={`bg-[#f8f8f8] py-10 sm:py-14 ${
        showBreadcrumbs ? "pb-24 md:pb-14" : ""
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {showBreadcrumbs && (
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-gray-500"
          >
            <Link to="/" className="hover:text-black">
              Home
            </Link>
            {categoryBreadcrumbs.length > 0 ? (
              categoryBreadcrumbs.map((node) => (
                <span key={node.id} className="inline-flex items-center gap-2">
                  <span>/</span>
                  <Link
                    to={`/collections/${node.slug}`}
                    className="hover:text-black"
                  >
                    {node.name}
                  </Link>
                </span>
              ))
            ) : (
              <>
                {listingGender && (
                  <>
                    <span>/</span>
                    <Link
                      to={`/collections/${listingGender.toLowerCase() === "unisex" ? "all" : listingGender.toLowerCase()}`}
                      className="hover:text-black"
                    >
                      {listingGender}
                    </Link>
                  </>
                )}
                <span>/</span>
                <Link
                  to={`/collections/${String(product.category || "all").toLowerCase().replace(/\s+/g, "-")}`}
                  className="hover:text-black"
                >
                  {product.category}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="truncate font-semibold text-gray-900">
              {product.name}
            </span>
          </nav>
        )}

        <div className="rounded-4xl bg-white p-6 shadow-sm md:p-10">
          <div className="grid gap-10 lg:grid-cols-2">
            {/* LEFT SIDE — GALLERY + LIGHTBOX */}
            <ProductGallery
              images={galleryImages}
              productName={product.name}
              discountPercent={discountPercent}
              isNewArrival={product.isNewArrival}
              isBestSeller={product.isBestSeller}
            />

            {/* RIGHT SIDE — VARIANT INFO & ACTIONS */}
            <div className="flex flex-col justify-center">
              <div className="border-b border-gray-200 pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm uppercase tracking-[0.3em] text-gray-500">
                    {product.brand}
                  </p>

                  {product.numReviews > 0 && (
                    <div className="flex items-center gap-1.5 text-sm">
                      <FaStar className="h-4 w-4 text-amber-400" />
                      <span className="font-semibold text-gray-900">
                        {Number(product.rating).toFixed(1)}
                      </span>
                      {showBreadcrumbs ? (
                        <a
                          href="#customer-reviews"
                          className="text-gray-500 underline underline-offset-4 hover:text-black"
                        >
                          ({product.numReviews} reviews)
                        </a>
                      ) : (
                        <span className="text-gray-500">
                          ({product.numReviews} reviews)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <h1 className="mt-3 text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
                  {product.name}
                </h1>

                {/* Price + Stock Badge */}
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <p className="text-3xl font-bold text-black">
                    {formatPrice(price, product.currency || "USD")}
                    {bookingFlow && product.pricingModel === "hourly"
                      ? " / hr"
                      : ""}
                  </p>

                  {originalPrice && originalPrice > price && (
                    <>
                      <p className="text-lg text-gray-500 line-through">
                        {formatPrice(originalPrice, product.currency || "USD")}
                      </p>
                      <span className="rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
                        SAVE {discountPercent}%
                      </span>
                    </>
                  )}

                  {buyNow ? (
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${stockMeta.toneClass}`}
                    >
                      {stockMeta.label}
                    </span>
                  ) : (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${flowMeta.toneClass}`}
                    >
                      {flowMeta.label}
                    </span>
                  )}

                  {contactSeller && product.isNegotiable && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                      Negotiable
                    </span>
                  )}
                </div>

                {product.seller && (
                  <p className="mt-2 text-xs text-gray-500">
                    Listed by{" "}
                    <span className="font-semibold text-gray-800">
                      {product.seller.storeName}
                    </span>
                    {product.location?.city
                      ? ` · ${product.location.subCity ? `${product.location.subCity}, ` : ""}${product.location.city}`
                      : ""}
                  </p>
                )}

                <p className="mt-5 leading-relaxed text-gray-600">
                  {product.description}
                </p>
              </div>

              {buyNow ? (
                <>
                  {/* Colors */}
                  {colors.length > 0 && (
                    <div className="mt-7">
                      <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-700">
                        Color:{" "}
                        <span className="font-normal text-gray-500">
                          {selectedColor || "Select"}
                        </span>
                      </p>

                      <div className="flex flex-wrap gap-3">
                        {colors.map(({ color, colorHex }) => (
                          <button
                            type="button"
                            aria-label={`Select ${color} color`}
                            key={color}
                            className={`h-10 w-10 rounded-full border-2 transition hover:scale-110 ${
                              selectedColor === color
                                ? "border-black ring-2 ring-black ring-offset-2"
                                : "border-gray-300"
                            }`}
                            style={{ backgroundColor: colorHex }}
                            onClick={() => handleColorSelect(color)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Sizes + Size Guide Trigger */}
                  {sizes.length > 0 && (
                    <div className="mt-7">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                          {product.categoryId === "smartphones" ? "Capacity" : "Size"}:{" "}
                          <span className="font-normal text-gray-500">
                            {selectedSize || "Select"}
                          </span>
                        </p>

                        {product.categoryId !== "smartphones" && (
                          <button
                            type="button"
                            onClick={() => setIsSizeGuideOpen(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 underline underline-offset-4 transition hover:text-black"
                          >
                            <FaRulerHorizontal className="h-3.5 w-3.5" />
                            Size Guide
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3">
                        {sizes.map(({ size, inStock }) => (
                          <button
                            type="button"
                            key={size}
                            aria-label={`Select ${size}${inStock ? "" : " (out of stock)"}`}
                            onClick={() => handleSizeSelect(size)}
                            className={`rounded-xl border px-5 py-3 text-sm font-medium transition-all duration-200 ${
                              selectedSize === size
                                ? inStock
                                  ? "border-black bg-black text-white"
                                  : "border-red-500 bg-red-50 text-red-700"
                                : inStock
                                  ? "border-gray-300 hover:border-black hover:bg-black hover:text-white"
                                  : "border-dashed border-gray-200 text-gray-500 line-through hover:border-gray-400"
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity */}
                  {activeStock > 0 && (
                    <div className="mt-7">
                      <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-700">
                        Quantity
                      </p>

                      <div className="flex w-fit items-center rounded-2xl border border-gray-300">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => handleQuantityChange(-1)}
                          disabled={quantity <= 1}
                          className={`px-5 py-3 text-lg transition hover:bg-gray-100 ${
                            quantity <= 1 ? "cursor-not-allowed opacity-50" : ""
                          }`}
                        >
                          -
                        </button>

                        <span className="px-6 text-lg font-semibold">
                          {quantity}
                        </span>

                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => handleQuantityChange(1)}
                          disabled={quantity >= activeStock}
                          className={`px-5 py-3 text-lg transition hover:bg-gray-100 ${
                            quantity >= activeStock
                              ? "cursor-not-allowed opacity-50"
                              : ""
                          }`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Primary Actions */}
                  <div className="mt-8 flex flex-col gap-4 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={activeStock === 0}
                      className={`flex-1 rounded-2xl bg-black py-4 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 ${
                        activeStock === 0 ? "cursor-not-allowed opacity-50" : ""
                      }`}
                    >
                      {activeStock === 0 ? "Out of Stock" : "Add to Cart"}
                    </button>

                    <button
                      type="button"
                      onClick={handleWishlistToggle}
                      className={`flex-1 rounded-2xl border py-4 text-sm font-semibold uppercase tracking-wide transition ${
                        isInWishlist
                          ? "border-black bg-black text-white"
                          : "border-gray-300 text-gray-900 hover:border-black hover:bg-black hover:text-white"
                      }`}
                    >
                      {isInWishlist ? "Remove from Wishlist" : "Add to Wishlist"}
                    </button>
                  </div>

                  {/* Back-in-Stock Alert when chosen variant SKU is sold out */}
                  {activeStock === 0 && activeVariant?.sku && (
                    <BackInStockNotify
                      key={activeVariant.sku}
                      sku={activeVariant.sku}
                      productName={product.name}
                      color={selectedColor}
                      size={selectedSize}
                    />
                  )}
                </>
              ) : contactSeller ? (
                <>
                  <ContactSellerPanel listing={product} />
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleWishlistToggle}
                      className={`flex-1 rounded-2xl border py-3 text-xs font-semibold uppercase tracking-wide transition ${
                        isInWishlist
                          ? "border-black bg-black text-white"
                          : "border-gray-300 text-gray-900 hover:border-black hover:bg-black hover:text-white"
                      }`}
                    >
                      {isInWishlist ? "Saved to Wishlist" : "Save Listing"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <ServiceBookingPanel listing={product} />
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleWishlistToggle}
                      className={`flex-1 rounded-2xl border py-3 text-xs font-semibold uppercase tracking-wide transition ${
                        isInWishlist
                          ? "border-black bg-black text-white"
                          : "border-gray-300 text-gray-900 hover:border-black hover:bg-black hover:text-white"
                      }`}
                    >
                      {isInWishlist ? "Saved to Wishlist" : "Save Service"}
                    </button>
                  </div>
                </>
              )}

              {!bookingFlow && (
                <button
                  type="button"
                  onClick={() => toggleCompare(product)}
                  aria-pressed={isComparing}
                  className="mt-3 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-slate-600 underline underline-offset-4 hover:text-black"
                >
                  <HiOutlineScale className="h-4 w-4" />
                  {isComparing ? "In Comparison Tray" : "Compare with another item"}
                </button>
              )}

              {!bookingFlow && (
                <CrossFlowBundlePanel
                  key={`bundles-${product._id}`}
                  listing={product}
                  activeVariant={activeVariant}
                  primaryPriceUsd={price}
                />
              )}

              {/* Schema-Driven Specs Table & Per-Type Trust Panel */}
              <ListingSpecsTable
                listing={product}
                activeVariant={activeVariant}
              />
              <ListingTrustPanel listing={product} />

              {/* Policy, Care & Details Accordions */}
              <ProductInfoAccordions
                product={product}
                activeVariant={activeVariant}
              />
            </div>
          </div>

          <CompleteTheLook items={complementaryProducts} basePrice={price} />

          {showBreadcrumbs && <ProductReviews product={product} />}

          <div className="mt-16">
            <h2 className="mb-6 text-center text-2xl font-bold text-gray-900">
              You may also like
            </h2>
            <ProductGrid products={similarProducts} />
          </div>
        </div>
      </div>

      {showBreadcrumbs && (
        <RecentlyViewedSection excludeProductId={product._id} />
      )}

      {showBreadcrumbs && (
        <StickyMobileActionBar
          priceLabel={`${formatPrice(price, product.currency || "USD")}${bookingFlow && product.pricingModel === "hourly" ? "/hr" : ""}`}
          secondaryLabel={
            buyNow
              ? stockMeta.label
              : product.seller?.storeName || flowMeta.shortLabel
          }
          primaryLabel={
            buyNow
              ? activeStock === 0
                ? "Out of Stock"
                : "Add to Cart"
              : contactSeller
                ? "Make Offer"
                : "Book Service"
          }
          disabled={buyNow && activeStock === 0}
          onPrimaryAction={
            buyNow ? handleAddToCart : handleScrollToPrimaryAction
          }
        />
      )}

      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        category={product.category}
        fit={product.fit}
        modelInfo={product.modelInfo}
      />
    </div>
  );
}

export default function ProductDetails({ product: propProduct = null }) {
  const { id } = useParams();
  const { publishedProducts, isLoading: isContextLoading } = useProducts();

  const isRouteMode = Boolean(!propProduct && id);
  const listingQuery = useListingByIdQuery(id, {
    includeDrafts: false,
    enabled: isRouteMode,
  });

  const isLoading = isRouteMode ? listingQuery.isPending : isContextLoading;

  const resolvedProduct = useMemo(() => {
    if (propProduct) return propProduct;
    if (id) {
      return listingQuery.data || null;
    }
    return (
      publishedProducts.find((item) => item.isBestSeller) ||
      publishedProducts[0] ||
      null
    );
  }, [propProduct, id, listingQuery.data, publishedProducts]);

  useEffect(() => {
    if (!propProduct && id && resolvedProduct?._id) {
      recordProductView(resolvedProduct._id);
      analytics.viewItem(resolvedProduct, getDefaultVariant(resolvedProduct));
    }
  }, [propProduct, id, resolvedProduct]);

  // Product structured data: this is what puts price, availability, and star
  // ratings into search results. Offers are emitted per sellable variant or single listing price.
  const productJsonLd = useMemo(() => {
    if (!resolvedProduct) return null;

    const variants = getVariants(resolvedProduct);
    const images = getListingDisplayImages(resolvedProduct).map(
      (img) => img.url,
    );
    const { price: singlePrice } = getListingPriceRange(resolvedProduct);
    const material = getListingMaterial(resolvedProduct);

    const offers =
      variants.length > 0
        ? variants.map((variant) => ({
            "@type": "Offer",
            sku: variant.sku,
            price: Number(variant.price).toFixed(2),
            priceCurrency: resolvedProduct.currency || "USD",
            availability:
              variant.stock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
          }))
        : [
            {
              "@type": "Offer",
              price: Number(singlePrice).toFixed(2),
              priceCurrency: resolvedProduct.currency || "USD",
              availability:
                resolvedProduct.status === "sold"
                  ? "https://schema.org/OutOfStock"
                  : "https://schema.org/InStock",
            },
          ];

    const schema = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: resolvedProduct.name,
      description: resolvedProduct.description,
      sku: variants[0]?.sku || resolvedProduct._id,
      image: images,
      brand: resolvedProduct.brand
        ? { "@type": "Brand", name: resolvedProduct.brand }
        : undefined,
      category: resolvedProduct.category,
      material: material || undefined,
      offers,
    };

    if (resolvedProduct.numReviews > 0) {
      schema.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: Number(resolvedProduct.rating).toFixed(1),
        reviewCount: resolvedProduct.numReviews,
      };
    }

    return schema;
  }, [resolvedProduct]);

  // Home renders this component as a showcase; only the real PDP route owns
  // the document title and canonical URL.
  const isStandaloneRoute = !propProduct && Boolean(id);
  useDocumentMeta({
    title: isStandaloneRoute ? resolvedProduct?.name : undefined,
    description: isStandaloneRoute
      ? resolvedProduct?.description?.slice(0, 160)
      : undefined,
    image: isStandaloneRoute
      ? getListingDisplayImages(resolvedProduct)[0]?.url
      : "",
    jsonLd: isStandaloneRoute ? productJsonLd : null,
  });

  const similarProducts = useMemo(
    () => getRelatedListingsFromList(publishedProducts, resolvedProduct, 4),
    [publishedProducts, resolvedProduct],
  );

  const complementaryProducts = useMemo(
    () => getComplementaryListings(publishedProducts, resolvedProduct, 3),
    [publishedProducts, resolvedProduct],
  );

  if (isLoading && !resolvedProduct) {
    return (
      <div className="bg-[#f8f8f8] py-14">
        <div className="mx-auto max-w-7xl animate-pulse rounded-4xl bg-white p-6 md:p-10">
          <div className="grid gap-10 lg:grid-cols-2">
            <div className="h-125 rounded-[28px] bg-gray-200" />
            <div className="space-y-4 py-8">
              <div className="h-4 w-32 rounded bg-gray-200" />
              <div className="h-10 w-3/4 rounded bg-gray-200" />
              <div className="h-8 w-40 rounded bg-gray-200" />
              <div className="h-24 w-full rounded bg-gray-200" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!resolvedProduct) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Product not found</h2>
        <p className="mt-2 text-gray-500">
          This item may have been removed or is no longer available.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/collections/all"
            className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Browse All Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ProductDetailsContent
      key={resolvedProduct._id}
      product={resolvedProduct}
      similarProducts={similarProducts}
      complementaryProducts={complementaryProducts}
      showBreadcrumbs={!propProduct && Boolean(id)}
    />
  );
}
