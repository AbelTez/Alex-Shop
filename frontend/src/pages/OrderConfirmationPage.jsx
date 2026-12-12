import { HiOutlineCheckCircle, HiOutlinePrinter } from "react-icons/hi2";
import { Link, useLocation, useParams } from "react-router-dom";
import DiasporaRecipientCard from "../components/Marketplace/DiasporaRecipientCard";
import { BuyerHandoffPassCard } from "../components/Marketplace/HandoffQrCode";
import LinkedBookingsCard from "../components/Marketplace/LinkedBookingsCard";
import { useAuth } from "../context/authContext";
import { useMarketplace } from "../context/marketplaceContext";
import { useOrderByIdQuery } from "../hooks/queries/useOrdersQueries";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

function formatEstimatedWindow(
  createdAt,
  shippingMethod = "",
  formatDate = (d) =>
    new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
) {
  const baseDate = new Date(createdAt || Date.now());
  const isExpress = shippingMethod.toLowerCase().includes("express");
  const minDate = new Date(baseDate);
  const maxDate = new Date(baseDate);
  minDate.setDate(baseDate.getDate() + (isExpress ? 1 : 4));
  maxDate.setDate(baseDate.getDate() + (isExpress ? 2 : 7));

  return `${formatDate(minDate)} – ${formatDate(maxDate)}`;
}

export default function OrderConfirmationPage() {
  useDocumentMeta({
    title: "Order Confirmed",
    description:
      "Your Rabbit Store order has been placed.",
    noIndex: true,
  });

  const { id } = useParams();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { formatDate } = useMarketplace();
  const stateOrder = location.state?.order || null;
  const needsFetch = Boolean(id && stateOrder?._id !== id);
  const orderQuery = useOrderByIdQuery(needsFetch ? id : undefined);

  const isLoading = needsFetch && orderQuery.isPending;
  const order =
    stateOrder && (!id || stateOrder._id === id)
      ? stateOrder
      : orderQuery.data || null;
  const orderError = orderQuery.error?.message || "";

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="animate-pulse space-y-6 rounded-2xl border border-gray-100 bg-white p-8">
          <div className="mx-auto h-10 w-64 rounded bg-gray-200" />
          <div className="h-32 rounded-xl bg-gray-100" />
          <div className="h-32 rounded-xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          No order confirmation found
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          {orderError ||
            "Place an order from checkout or view your saved order history."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/collections/all"
            className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Continue Shopping
          </Link>
          {isAuthenticated && (
            <Link
              to="/my-orders"
              className="rounded-full border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-800 hover:border-black"
            >
              My Orders
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 text-center">
        <HiOutlineCheckCircle className="mx-auto h-14 w-14 text-emerald-600" />
        <h1 className="mt-3 text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
          Thank you for your order!
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Confirmation sent to{" "}
          <span className="font-semibold text-gray-800">
            {order.customerEmail}
          </span>
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        {/* Top Meta */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Order Reference
            </p>
            <h2 className="mt-1 font-mono text-xl font-bold text-gray-900">
              #{order._id}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Placed on {formatDate(order.createdAt)}
            </p>
            {order.trackingNumber && (
              <p className="mt-1 text-xs text-gray-500">
                Tracking ID:{" "}
                <span className="font-mono font-semibold text-gray-800">
                  {order.trackingNumber}
                </span>
              </p>
            )}
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Est. Delivery:{" "}
              {formatEstimatedWindow(
                order.createdAt,
                order.shippingMethod,
                formatDate,
              )}
            </span>
            <p className="mt-2 text-xs text-gray-500">{order.shippingMethod}</p>
            {order.escrow && (
              <div className="mt-2 flex flex-col items-start gap-1 sm:items-end">
                <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase text-emerald-800">
                  Escrow {order.escrow.status}: $
                  {Number(order.escrow.heldAmount || order.totalPrice || 0).toFixed(2)}
                </span>
                <Link
                  to={`/order/${order._id}`}
                  className="inline-flex rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold uppercase text-white hover:bg-black"
                >
                  Manage Escrow Timeline →
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Buyer Handoff Pass Card (6-digit PIN + SVG QR) */}
        {order.escrow?.status === "held" && order.escrow?.handoffPin && (
          <div className="mt-5">
            <BuyerHandoffPassCard
              orderId={order._id}
              handoffPin={order.escrow.handoffPin}
              handoffToken={order.escrow.handoffToken}
              compact
              diasporaRecipient={
                order.diasporaOrder?.enabled ? order.diasporaOrder : undefined
              }
            />
          </div>
        )}

        <DiasporaRecipientCard
          diasporaOrder={order.diasporaOrder}
          settlementCurrency={order.settlementCurrency}
        />

        {/* Merchant Split Sub-Orders */}
        {Array.isArray(order.subOrders) && order.subOrders.length > 0 && (
          <div className="my-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
              Merchant Shipments ({order.subOrders.length})
            </p>
            <div className="space-y-3">
              {order.subOrders.map((sub) => (
                <div
                  key={sub._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {sub.sellerSlug ? (
                        <Link
                          to={`/store/${sub.sellerSlug}`}
                          className="hover:underline"
                        >
                          {sub.sellerName}
                        </Link>
                      ) : (
                        sub.sellerName
                      )}{" "}
                      <span className="font-mono font-normal text-slate-500">
                        ({sub._id})
                      </span>
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      Tracking: <span className="font-mono">{sub.trackingNumber}</span> ·{" "}
                      Shipping:{" "}
                      {sub.shippingCost === 0
                        ? "Free"
                        : `$${Number(sub.shippingCost).toFixed(2)}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                      {sub.status}
                    </span>
                    <p className="mt-1 font-bold text-slate-900">
                      ${Number(sub.total).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <LinkedBookingsCard bookings={order.linkedBookings} headingLevel="h2" />

        {/* Items */}
        <div className="divide-y divide-gray-100 py-4">
          {order.orderItems.map((item) => (
            <div
              key={item.sku || item.productId}
              className="flex items-center gap-4 py-4"
            >
              <img
                loading="lazy"
                decoding="async"
                src={item.image}
                alt={item.name}
                className="h-18 w-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold text-gray-900 sm:text-base">
                  {item.name}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  Size: {item.size} · Color: {item.color}
                  {item.sku ? ` · SKU: ${item.sku}` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                <p className="text-sm font-bold text-gray-900 sm:text-base">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Totals & Addresses */}
        <div className="grid gap-8 border-t border-gray-100 pt-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                Payment
              </h4>
              <p className="mt-1 text-sm text-gray-600">
                {order.paymentMethod} —{" "}
                <span
                  className={`font-semibold ${
                    order.isPaid ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {order.isPaid ? "Paid" : "Pay on Delivery"}
                </span>
              </p>
            </div>

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                Shipping Address
              </h4>
              <div className="mt-1 text-sm text-gray-600">
                <p className="font-medium text-gray-900">
                  {order.shippingAddress?.firstName}{" "}
                  {order.shippingAddress?.lastName}
                </p>
                <p>{order.shippingAddress?.address}</p>
                <p>
                  {order.shippingAddress?.city},{" "}
                  {order.shippingAddress?.postalCode}
                </p>
                <p>{order.shippingAddress?.country}</p>
              </div>
            </div>

            {order.billingAddress && (
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wide text-gray-900">
                  Billing Address
                </h4>
                <p className="mt-1 text-sm text-gray-600">
                  {order.billingAddress.address}, {order.billingAddress.city},{" "}
                  {order.billingAddress.country}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-gray-50 p-5 text-sm">
            <h4 className="mb-3 font-bold uppercase tracking-wide text-gray-900">
              Summary
            </h4>
            <div className="space-y-2 text-gray-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${Number(order.subtotal || 0).toFixed(2)}</span>
              </div>
              {Number(order.discount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Discount
                    {order.appliedCouponCode
                      ? ` (${order.appliedCouponCode})`
                      : ""}
                  </span>
                  <span>-${Number(order.discount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>
                  {Number(order.shippingCost) === 0
                    ? "Free"
                    : `$${Number(order.shippingCost).toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>${Number(order.tax || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900">
                <span>Total</span>
                <span>${Number(order.totalPrice || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-6 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-700 transition hover:border-black hover:text-black"
          >
            <HiOutlinePrinter className="h-4 w-4" />
            Print Receipt
          </button>

          <div className="flex flex-wrap gap-3">
            {isAuthenticated && (
              <Link
                to={`/order/${order._id}`}
                className="rounded-xl border border-black px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-black transition hover:bg-black hover:text-white"
              >
                View Order Details
              </Link>
            )}
            <Link
              to="/collections/all"
              className="rounded-xl bg-black px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
