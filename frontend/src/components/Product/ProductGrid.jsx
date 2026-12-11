import { Link } from "react-router-dom";
import {
  getProductDisplayImages,
  getProductPriceRange,
} from "../../utils/productHelpers";

export default function ProductGrid({ products = [], isLoading = false }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={`skeleton-${index}`}
            className="animate-pulse rounded-lg border border-gray-100 bg-white p-4"
          >
            <div className="mb-4 h-50 w-full rounded-lg bg-gray-200" />
            <div className="mb-2 h-4 w-3/4 rounded bg-gray-200" />
            <div className="h-4 w-1/3 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white py-12 text-center">
        <p className="text-base font-medium text-gray-600">No products found</p>
        <p className="mt-1 text-sm text-gray-400">
          Try selecting a different collection or resetting filters.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {products.map((item, index) => {
        const productId = item._id || item.id;
        const images = getProductDisplayImages(item);
        const { price, originalPrice, discountPercent } =
          getProductPriceRange(item);

        return (
          <Link
            to={`/product/${productId}`}
            key={`${productId ?? "product"}-${index}`}
            className="group rounded-lg border border-transparent p-4 transition-shadow duration-300 hover:border-gray-100 hover:shadow-lg"
          >
            <div className="rounded-lg bg-white p-4">
              <div className="relative mb-4 h-50 w-full overflow-hidden rounded-lg bg-gray-100">
                <img
                  src={images[0].url}
                  alt={images[0].altText || item.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {discountPercent > 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-black px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    -{discountPercent}%
                  </span>
                )}
              </div>

              <h3 className="mb-2 truncate text-sm font-medium text-gray-900">
                {item.name}
              </h3>

              <div className="flex items-center gap-2 text-sm">
                <p className="font-semibold tracking-tight text-gray-900">
                  ${price.toFixed(2)}
                </p>
                {originalPrice && originalPrice > price && (
                  <p className="text-xs text-gray-400 line-through">
                    ${originalPrice.toFixed(2)}
                  </p>
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
