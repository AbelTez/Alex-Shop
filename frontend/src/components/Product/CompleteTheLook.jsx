import { Link } from "react-router-dom";
import {
  getProductDisplayImages,
  getProductPriceRange,
} from "../../utils/productHelpers";

export default function CompleteTheLook({ items = [], basePrice = 0 }) {
  if (!items.length) return null;

  const lookTotal =
    basePrice +
    items.reduce((sum, item) => sum + getProductPriceRange(item).price, 0);

  return (
    <div className="mt-16 rounded-3xl border border-gray-100 bg-gray-50 p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gray-500">
            Styled Pairing
          </p>
          <h2 className="mt-1 text-2xl font-bold text-gray-900">
            Complete the Look
          </h2>
        </div>

        <p className="text-sm text-gray-600">
          Full outfit total:{" "}
          <span className="font-bold text-gray-900">
            ${lookTotal.toFixed(2)}
          </span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {items.map((item) => {
          const cover = getProductDisplayImages(item)[0];
          const { price } = getProductPriceRange(item);

          return (
            <Link
              key={item._id}
              to={`/product/${item._id}`}
              className="group flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-3 transition hover:border-gray-300 hover:shadow-md"
            >
              <img
                loading="lazy"
                decoding="async"
                src={cover.url}
                alt={cover.altText || item.name}
                className="h-20 w-18 shrink-0 rounded-xl object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {item.category}
                </span>
                <h3 className="truncate text-sm font-semibold text-gray-900">
                  {item.name}
                </h3>
                <p className="mt-1 text-sm font-bold text-gray-900">
                  ${price.toFixed(2)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
