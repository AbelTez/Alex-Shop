import { RiDeleteBin3Line } from "react-icons/ri";
import { Link } from "react-router-dom";
import { useCart } from "../../context/cartContext";

export default function CartContents() {
  const { items, updateQuantity, removeItem, closeDrawer } = useCart();

  return (
    <div className="space-y-4">
      {items.map((product) => {
        const isUnavailable = Boolean(product.isUnavailable);
        const atMaxStock = product.quantity >= product.maxStock;

        return (
          <div
            key={product.sku}
            className={`flex items-start justify-between gap-4 rounded-2xl border p-4 shadow-sm transition ${
              isUnavailable
                ? "border-red-200 bg-red-50/40"
                : "border-gray-200 bg-white hover:shadow-md"
            }`}
          >
            {/* Left Section */}
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <Link
                to={`/product/${product.productId}`}
                onClick={closeDrawer}
                className="shrink-0 overflow-hidden rounded-xl bg-gray-100"
              >
                <img
                  loading="lazy"
                  decoding="async"
                  src={product.image}
                  alt={product.name}
                  className={`h-24 w-20 object-cover transition duration-300 ${
                    isUnavailable ? "opacity-50 grayscale" : "hover:scale-105"
                  }`}
                />
              </Link>

              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <Link
                    to={`/product/${product.productId}`}
                    onClick={closeDrawer}
                    className="block truncate text-sm font-semibold text-gray-900 hover:underline sm:text-base"
                  >
                    {product.name}
                  </Link>

                  {product.sellerName && (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      Sold by {product.sellerName}
                    </p>
                  )}

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                    {product.itemType === "service_booking" && product.serviceBooking ? (
                      <>
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-950">
                          {product.serviceBooking.slot}
                        </span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          Area: {product.serviceBooking.serviceArea}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          Size: {product.size}
                        </span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          Color: {product.color}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {isUnavailable ? (
                  <div className="pt-1">
                    <span className="inline-flex items-center rounded-full border border-red-200 bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                      {product.unavailableReason || "Unavailable"} — remove to
                      checkout
                    </span>
                  </div>
                ) : (
                  <>
                    {product.itemType === "service_booking" ? (
                      <div className="pt-1">
                        <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-900">
                          Scheduled Service Slot (1× · $0 shipping)
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <div className="flex items-center overflow-hidden rounded-lg border border-gray-300">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${product.name}`}
                            disabled={product.quantity <= 1}
                            onClick={() =>
                              updateQuantity(product.sku, product.quantity - 1)
                            }
                            className="px-2.5 py-1 text-base text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            -
                          </button>

                          <span className="px-3 text-sm font-medium">
                            {product.quantity}
                          </span>

                          <button
                            type="button"
                            aria-label={`Increase quantity of ${product.name}`}
                            disabled={atMaxStock}
                            onClick={() =>
                              updateQuantity(product.sku, product.quantity + 1)
                            }
                            className="px-2.5 py-1 text-base text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        {atMaxStock && (
                          <span className="text-[11px] font-medium text-amber-600">
                            Max stock
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-sm font-semibold text-gray-700">
                      ${product.price.toFixed(2)} each
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Right Section */}
            <div className="flex flex-col items-end justify-between gap-4 self-stretch">
              <button
                type="button"
                aria-label={`Remove ${product.name} (${product.color}, ${product.size}) from cart`}
                onClick={() => removeItem(product.sku)}
                className="rounded-full p-2 text-red-500 transition hover:bg-red-50 hover:text-red-600"
              >
                <RiDeleteBin3Line className="h-5 w-5" />
              </button>

              <div className="text-right">
                <p className="text-xs text-gray-500">Subtotal</p>
                {isUnavailable ? (
                  <p className="text-sm font-semibold text-red-600">
                    Unavailable
                  </p>
                ) : (
                  <p className="text-base font-bold text-gray-900">
                    ${(product.price * product.quantity).toFixed(2)}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
