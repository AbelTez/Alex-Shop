import { useEffect, useMemo, useState } from "react";
import { FaRulerHorizontal, FaStar } from "react-icons/fa";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  API_STORAGE_KEYS,
  STORAGE_SYNC_EVENT,
} from "../../api/mockClient";
import * as productsApi from "../../api/productsApi";
import { useCart } from "../../context/cartContext";
import { useProducts } from "../../context/productContext";
import { useWishlist } from "../../context/wishlistContext";
import { useDocumentMeta } from "../../hooks/useDocumentMeta";
import { analytics } from "../../utils/analytics";
import { recordProductView } from "../../utils/recentlyViewedHelpers";
import {
  findVariant,
  getComplementaryProducts,
  getDefaultVariant,
  getProductColors,
  getProductDisplayImages,
  getProductPriceRange,
  getProductSizes,
  getProductTotalStock,
  getRelatedProductsFromList,
  getStockStatus,
  getVariants,
} from "../../utils/productHelpers";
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
  const defaultVariant = getDefaultVariant(product);
  const [selectedColor, setSelectedColor] = useState(
    defaultVariant?.color || "",
  );
  const [selectedSize, setSelectedSize] = useState(defaultVariant?.size || "");
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const { addItem, openDrawer } = useCart();
  const { isInWishlist: checkWishlist, toggleWishlist } = useWishlist();
  const isInWishlist = checkWishlist(product._id);

  const colors = useMemo(() => getProductColors(product), [product]);
  const sizes = useMemo(
    () => getProductSizes(product, selectedColor),
    [product, selectedColor],
  );
  const activeVariant = useMemo(
    () => findVariant(product, selectedColor, selectedSize),
    [product, selectedColor, selectedSize],
  );
  const galleryImages = useMemo(
    () => getProductDisplayImages(product, selectedColor),
    [product, selectedColor],
  );

  const { price, originalPrice, discountPercent } = getProductPriceRange(
    product,
    activeVariant,
  );
  const activeStock = activeVariant
    ? activeVariant.stock
    : getProductTotalStock(product, selectedColor);
  const stockMeta = getStockStatus(activeStock);

  const handleColorSelect = (color) => {
    setSelectedColor(color);

    const colorSizes = getProductSizes(product, color);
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

  const genderSlug = String(product.gender || "all").toLowerCase();
  const categorySlug = String(product.category || "all")
    .toLowerCase()
    .replace(/\s+/g, "-");

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {showBreadcrumbs && (
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-gray-500"
          >
            <Link to="/" className="hover:text-black">
              Home
            </Link>
            <span>/</span>
            <Link
              to={`/collections/${genderSlug === "unisex" ? "all" : genderSlug}`}
              className="hover:text-black"
            >
              {product.gender}
            </Link>
            <span>/</span>
            <Link
              to={`/collections/${categorySlug}`}
              className="hover:text-black"
            >
              {product.category}
            </Link>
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
                        <span className="text-gray-400">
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
                    ${price.toFixed(2)}
                  </p>

                  {originalPrice && originalPrice > price && (
                    <>
                      <p className="text-lg text-gray-400 line-through">
                        ${originalPrice.toFixed(2)}
                      </p>
                      <span className="rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
                        SAVE {discountPercent}%
                      </span>
                    </>
                  )}

                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${stockMeta.toneClass}`}
                  >
                    {stockMeta.label}
                  </span>
                </div>

                <p className="mt-5 leading-relaxed text-gray-600">
                  {product.description}
                </p>
              </div>

              {/* Colors */}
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

              {/* Sizes + Size Guide Trigger */}
              <div className="mt-7">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold uppercase tracking-wide text-gray-700">
                    Size:{" "}
                    <span className="font-normal text-gray-500">
                      {selectedSize || "Select"}
                    </span>
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 underline underline-offset-4 transition hover:text-black"
                  >
                    <FaRulerHorizontal className="h-3.5 w-3.5" />
                    Size Guide
                  </button>
                </div>

                <div className="flex flex-wrap gap-3">
                  {sizes.map(({ size, inStock }) => (
                    <button
                      type="button"
                      key={size}
                      aria-label={`Select size ${size}${inStock ? "" : " (out of stock)"}`}
                      onClick={() => handleSizeSelect(size)}
                      className={`rounded-xl border px-5 py-3 text-sm font-medium transition-all duration-200 ${
                        selectedSize === size
                          ? inStock
                            ? "border-black bg-black text-white"
                            : "border-red-500 bg-red-50 text-red-700"
                          : inStock
                            ? "border-gray-300 hover:border-black hover:bg-black hover:text-white"
                            : "border-dashed border-gray-200 text-gray-400 line-through hover:border-gray-400"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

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

  const [fetchedState, setFetchedState] = useState({
    product: null,
    loadedId: "",
    error: null,
  });

  useEffect(() => {
    if (propProduct || !id) return undefined;

    let active = true;
    const controller = new AbortController();

    const loadProduct = (delayMs, signal) =>
      productsApi
        .getProductById(id, { includeDrafts: false, delayMs, signal })
        .then((product) => {
          if (!active) return;
          setFetchedState({ product, loadedId: id, error: null });
        })
        .catch((err) => {
          if (!active || err?.name === "AbortError") return;
          setFetchedState({
            product: null,
            loadedId: id,
            error: err?.message || "Product not found",
          });
        });

    void loadProduct(200, controller.signal);

    const handleSync = () => {
      void loadProduct(0);
    };

    const handleCrossTabSync = (event) => {
      if (event.key === API_STORAGE_KEYS.PRODUCTS) handleSync();
    };
    const handleInTabSync = (event) => {
      if (event.detail?.key === API_STORAGE_KEYS.PRODUCTS) handleSync();
    };

    window.addEventListener("storage", handleCrossTabSync);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTabSync);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleCrossTabSync);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTabSync);
    };
  }, [propProduct, id]);

  const isRouteMode = Boolean(!propProduct && id);
  const isRouteLoading = isRouteMode && fetchedState.loadedId !== id;
  const isLoading = isRouteMode ? isRouteLoading : isContextLoading;

  const resolvedProduct = useMemo(() => {
    if (propProduct) return propProduct;
    if (id) {
      return fetchedState.loadedId === id ? fetchedState.product : null;
    }
    return (
      publishedProducts.find((item) => item.isBestSeller) ||
      publishedProducts[0] ||
      null
    );
  }, [propProduct, id, fetchedState, publishedProducts]);

  useEffect(() => {
    if (!propProduct && id && resolvedProduct?._id) {
      recordProductView(resolvedProduct._id);
      analytics.viewItem(resolvedProduct, getDefaultVariant(resolvedProduct));
    }
  }, [propProduct, id, resolvedProduct]);

  // Product structured data: this is what puts price, availability, and star
  // ratings into search results. Offers are emitted per sellable variant.
  const productJsonLd = useMemo(() => {
    if (!resolvedProduct) return null;

    const variants = getVariants(resolvedProduct);
    const images = getProductDisplayImages(resolvedProduct).map(
      (img) => img.url,
    );

    const schema = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: resolvedProduct.name,
      description: resolvedProduct.description,
      sku: variants[0]?.sku,
      image: images,
      brand: { "@type": "Brand", name: resolvedProduct.brand },
      category: resolvedProduct.category,
      material: resolvedProduct.material || undefined,
      offers: variants.map((variant) => ({
        "@type": "Offer",
        sku: variant.sku,
        price: Number(variant.price).toFixed(2),
        priceCurrency: "USD",
        availability:
          variant.stock > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
      })),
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
      ? getProductDisplayImages(resolvedProduct)[0]?.url
      : "",
    jsonLd: isStandaloneRoute ? productJsonLd : null,
  });

  const similarProducts = useMemo(
    () => getRelatedProductsFromList(publishedProducts, resolvedProduct, 4),
    [publishedProducts, resolvedProduct],
  );

  const complementaryProducts = useMemo(
    () => getComplementaryProducts(publishedProducts, resolvedProduct, 3),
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
