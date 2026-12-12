import { useState } from "react";
import {
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlinePrinter,
  HiOutlineTruck,
} from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/authContext";
import { useCart } from "../context/cartContext";
import { useMarketplace } from "../context/marketplaceContext";
import { useOrders } from "../context/orderContext";
import { useProducts } from "../context/productContext";
import DiasporaRecipientCard from "../components/Marketplace/DiasporaRecipientCard";
import EscrowTimelinePanel from "../components/Marketplace/EscrowTimelinePanel";
import LinkedBookingsCard from "../components/Marketplace/LinkedBookingsCard";
import { useOrderByIdQuery } from "../hooks/queries/useOrdersQueries";
import { useModalBehavior } from "../hooks/useModalBehavior";
import { reorderOrderItems } from "../utils/reorderHelpers";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
const TRACKING_STEPS = ["Order Placed", "Processing", "Shipped", "Delivered"];

const RETURN_REASONS = [
  "Wrong size / fit",
  "Changed mind",
  "Item damaged or defective",
  "Received wrong item",
];

function getStepIndex(status) {
  if (status === "Delivered") return 3;
  if (status === "Shipped") return 2;
  if (status === "Processing") return 1;
  return 0;
}

function ReturnRequestModal({ isOpen, onClose, orderId, onSubmitReturn }) {
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useModalBehavior({ isOpen, onClose });

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const fullReason = notes.trim() ? `${reason} — ${notes.trim()}` : reason;
      await onSubmitReturn(orderId, fullReason);
      toast.success("Return request approved — RMA label ready!");
      onClose();
    } catch (err) {
      toast.error(err?.message || "Could not submit return request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 id="return-modal-title" className="text-lg font-bold text-gray-900">
            Request Return (#{orderId})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close return modal"
            className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100"
          >
            <IoMdClose className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="return-reason"
              className="mb-1.5 block text-xs font-semibold uppercase text-gray-600"
            >
              Reason for return
            </label>
            <select
              id="return-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
            >
              {RETURN_REASONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="return-notes"
              className="mb-1.5 block text-xs font-semibold uppercase text-gray-600"
            >
              Additional Notes (Optional)
            </label>
            <textarea
              id="return-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tell us more so we can process your refund faster..."
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-black"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-black px-5 py-2 text-xs font-semibold uppercase text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {isSubmitting ? "Submitting..." : "Generate RMA Label"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OrderDetailsPage() {
  useDocumentMeta({
    title: "Order Details",
    description:
      "View shipment progress, invoice, and return options for your order.",
    noIndex: true,
  });

  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { formatDate } = useMarketplace();
  const { publishedProducts } = useProducts();
  const { addItem, openDrawer } = useCart();
  const { cancelOrder, requestOrderReturn } = useOrders();

  const orderQuery = useOrderByIdQuery(id);
  const [showTrackingDetail, setShowTrackingDetail] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);

  const isLoading = Boolean(id && orderQuery.isPending);
  const order = orderQuery.data || null;
  const orderError = orderQuery.error?.message || "";

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <div className="animate-pulse space-y-6 rounded-2xl border border-gray-100 bg-white p-8">
          <div className="h-8 w-56 rounded bg-gray-200" />
          <div className="h-24 rounded-xl bg-gray-100" />
          <div className="h-48 rounded-xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Order not found</h2>
        <p className="mt-2 text-sm text-gray-500">
          {orderError || "We could not locate that order reference."}
        </p>
        <Link
          to="/my-orders"
          className="mt-6 inline-block rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
        >
          Back to My Orders
        </Link>
      </div>
    );
  }

  const isOwner =
    isAdmin ||
    order.customerEmail?.toLowerCase() === user?.email?.toLowerCase();

  if (!isOwner) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Access Denied</h2>
        <p className="mt-2 text-sm text-gray-500">
          You do not have permission to view this order.
        </p>
        <Link
          to="/my-orders"
          className="mt-6 inline-block rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to My Orders
        </Link>
      </div>
    );
  }

  const activeStep = getStepIndex(order.status);
  const isCancelledOrRefunded =
    order.status === "Cancelled" || order.status === "Refunded";

  const handleReorder = () => {
    const { addedCount, skippedItems } = reorderOrderItems(
      order,
      publishedProducts,
      addItem,
    );
    if (addedCount > 0) {
      toast.success(`Added ${addedCount} item(s) to your cart.`);
      if (skippedItems.length > 0) {
        toast.info(
          `Skipped ${skippedItems.map((s) => s.name).join(", ")} (unavailable).`,
        );
      }
      openDrawer();
    } else {
      toast.error("Items from this order are currently out of stock.");
    }
  };

  const handleCancelOrder = async () => {
    setIsCancelling(true);
    try {
      await cancelOrder(order._id, "Cancelled by customer");
      toast.success(`Order #${order._id} cancelled and stock restored.`);
    } catch (err) {
      toast.error(err?.message || "Unable to cancel this order.");
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl bg-white px-4 py-8 text-gray-800 sm:px-8">
      {/* Header + Actions */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
            Invoice & Tracking
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            Order #{order._id}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={handleReorder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800"
          >
            <HiOutlineArrowPath className="h-4 w-4" />
            Reorder
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 transition hover:border-black hover:text-black"
          >
            <HiOutlinePrinter className="h-4 w-4" />
            Print Invoice
          </button>

          {order.status === "Processing" && (
            <button
              type="button"
              disabled={isCancelling}
              onClick={handleCancelOrder}
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-red-700 transition hover:bg-red-100 disabled:opacity-50"
            >
              {isCancelling ? "Cancelling..." : "Cancel Order"}
            </button>
          )}

          {order.status === "Delivered" && !order.returnRequest && (
            <button
              type="button"
              onClick={() => setIsReturnModalOpen(true)}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-800 transition hover:border-black"
            >
              Request Return
            </button>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {/* Tracking Stepper / Cancelled Banner */}
        {isCancelledOrRefunded ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
            <h2 className="text-lg font-bold text-red-900">
              Order {order.status}
            </h2>
            <p className="mt-1 text-sm text-red-700">
              {order.cancellationReason ||
                (order.refundedAmount > 0
                  ? `Refunded $${Number(order.refundedAmount).toFixed(2)}`
                  : "This order has been closed.")}
            </p>
          </div>
        ) : (
          <section className="rounded-2xl border border-gray-100 bg-gray-50 p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Shipment Progress
                </h2>
                <p className="text-xs text-gray-500">
                  Placed on {formatDate(order.createdAt)}
                </p>
              </div>

              {order.trackingNumber && (
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-gray-600">
                    Tracking:{" "}
                    <strong className="text-gray-900">
                      {order.trackingNumber}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTrackingDetail((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:border-black print:hidden"
                  >
                    <HiOutlineTruck className="h-3.5 w-3.5" />
                    {showTrackingDetail ? "Hide Carrier Log" : "Track Package"}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {TRACKING_STEPS.map((label, idx) => {
                const completed = idx <= activeStep;
                const isCurrent = idx === activeStep;
                return (
                  <div
                    key={label}
                    className={`rounded-xl border p-3.5 transition ${
                      isCurrent
                        ? "border-black bg-white shadow-xs"
                        : completed
                          ? "border-emerald-200 bg-emerald-50/70"
                          : "border-gray-200 bg-white/60 opacity-60"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <HiOutlineCheckCircle
                        className={`h-5 w-5 ${
                          completed ? "text-emerald-600" : "text-gray-300"
                        }`}
                      />
                      <span className="text-xs font-bold uppercase tracking-wide text-gray-900">
                        {label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {showTrackingDetail && (
              <div className="mt-5 rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-600">
                <p className="font-semibold text-gray-900">
                  Carrier Updates ({order.shippingMethod})
                </p>
                <ul className="mt-2 space-y-1.5">
                  <li>
                    • Label created & order verified —{" "}
                    {new Date(order.createdAt).toLocaleString()}
                  </li>
                  {activeStep >= 2 && (
                    <li>
                      • Departed regional fulfillment hub ({order.trackingNumber})
                    </li>
                  )}
                  {activeStep >= 3 && (
                    <li className="font-semibold text-emerald-700">
                      • Delivered to {order.shippingAddress?.address},{" "}
                      {order.shippingAddress?.city}
                    </li>
                  )}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Multi-Vendor Sub-Orders Breakdown */}
        {Array.isArray(order.subOrders) && order.subOrders.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Merchant Shipments ({order.subOrders.length})
            </h2>
            <div className="space-y-3">
              {order.subOrders.map((sub) => (
                <div
                  key={sub._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs"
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
                      Tracking:{" "}
                      <span className="font-mono">{sub.trackingNumber}</span> ·{" "}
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
          </section>
        )}

        <LinkedBookingsCard bookings={order.linkedBookings} headingLevel="h2" />

        {/* Active Return / RMA Label Card */}
        {order.escrow && (
          <EscrowTimelinePanel
            order={order}
            actorName={user?.name || "Buyer"}
            isAdminView={isAdmin}
          />
        )}

        {/* Active Return / RMA Label Card */}
        {order.returnRequest && (
          <section className="rounded-2xl border border-purple-200 bg-purple-50 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-700">
                  Return Merchandise Authorization (RMA)
                </p>
                <h3 className="mt-1 font-mono text-lg font-bold text-gray-900">
                  {order.returnRequest.rmaCode} — {order.returnRequest.status}
                </h3>
                <p className="mt-1 text-sm text-gray-700">
                  Reason: {order.returnRequest.reason}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Carrier: {order.returnRequest.carrier || "Rabbit Express Returns"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-purple-400 bg-white px-4 py-2 text-xs font-semibold text-purple-900 hover:bg-purple-100 print:hidden"
              >
                Print Return Label
              </button>
            </div>
          </section>
        )}

        <DiasporaRecipientCard
          diasporaOrder={order.diasporaOrder}
          settlementCurrency={order.settlementCurrency}
        />

        {/* Shipping & Payment Breakdown */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h4 className="mb-3 text-base font-bold text-gray-900">
              Shipping Address
            </h4>
            <div className="space-y-1 text-sm text-gray-600">
              <p className="font-medium text-gray-900">
                {order.shippingAddress?.firstName}{" "}
                {order.shippingAddress?.lastName}
              </p>
              <p>{order.shippingAddress?.address}</p>
              <p>
                {order.shippingAddress?.city}, {order.shippingAddress?.postalCode}
              </p>
              <p>{order.shippingAddress?.country}</p>
              {order.shippingAddress?.phone && (
                <p className="text-xs text-gray-400">
                  {order.shippingAddress.phone}
                </p>
              )}
              <div className="mt-3 border-t border-gray-50 pt-3 text-xs text-gray-400">
                Method:{" "}
                <span className="font-semibold text-gray-700">
                  {order.shippingMethod}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <div>
              <h4 className="mb-3 text-base font-bold text-gray-900">
                Payment & Totals
              </h4>
              <p className="text-sm text-gray-600">
                Method:{" "}
                <span className="font-semibold text-gray-900">
                  {order.paymentMethod}
                </span>{" "}
                ({order.isPaid ? "Paid" : "Pending Payment"})
              </p>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-gray-100 pt-4 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${Number(order.subtotal || 0).toFixed(2)}</span>
              </div>
              {Number(order.discount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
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
              {Number(order.refundedAmount) > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Refunded</span>
                  <span>-${Number(order.refundedAmount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold text-gray-900">
                <span>Total</span>
                <span>${Number(order.totalPrice || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="border-b border-gray-100 bg-gray-50/70 px-6 py-4">
            <h4 className="text-base font-bold text-gray-900">Items Ordered</h4>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 align-middle">
              <thead className="bg-gray-50/40">
                <tr>
                  <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-400">
                    Product
                  </th>
                  <th className="px-6 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-gray-400">
                    Variant
                  </th>
                  <th className="px-6 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-gray-400">
                    Quantity
                  </th>
                  <th className="px-6 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-gray-400">
                    Price
                  </th>
                  <th className="px-6 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-gray-400">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white text-sm">
                {(order.orderItems || []).map((item) => (
                  <tr key={item.sku || item.productId}>
                    <td className="whitespace-nowrap px-6 py-4">
                      <Link
                        to={`/product/${item.productId}`}
                        className="flex items-center hover:underline"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          className="h-14 w-14 rounded-lg border border-gray-100 object-cover"
                          src={item.image}
                          alt={item.name}
                        />
                        <span className="ml-4 block max-w-xs truncate font-semibold text-gray-900">
                          {item.name}
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center text-xs text-gray-600">
                      <span className="rounded bg-gray-100 px-2.5 py-1 font-medium text-gray-800">
                        {item.color} / {item.size}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center font-medium text-gray-700">
                      {item.quantity}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right text-gray-500">
                      ${Number(item.price).toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold text-gray-900">
                      ${(item.price * item.quantity).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="print:hidden">
          <Link
            to="/my-orders"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Back to Order List
          </Link>
        </div>
      </div>

      <ReturnRequestModal
        isOpen={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        orderId={order._id}
        onSubmitReturn={requestOrderReturn}
      />
    </div>
  );
}
