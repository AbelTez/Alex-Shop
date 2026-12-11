import { useMemo, useState } from "react";
import { IoMdClose } from "react-icons/io";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useOrders } from "../../context/orderContext";
import { useModalBehavior } from "../../hooks/useModalBehavior";

const STATUS_OPTIONS = ["Processing", "Shipped", "Delivered", "Cancelled"];

function RefundModal({ order, onClose, onConfirmRefund }) {
  const maxRefundable = order
    ? Math.max(
        0,
        Number(
          ((order.totalPrice || 0) - (order.refundedAmount || 0)).toFixed(2),
        ),
      )
    : 0;

  const [amount, setAmount] = useState(String(maxRefundable));
  const [isRefunding, setIsRefunding] = useState(false);

  const dialogRef = useModalBehavior({
    isOpen: Boolean(order),
    onClose,
  });

  if (!order) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > maxRefundable) {
      toast.error(`Enter a refund amount between $0.01 and $${maxRefundable.toFixed(2)}.`);
      return;
    }

    setIsRefunding(true);
    try {
      await onConfirmRefund(order._id, numeric);
      toast.success(`Issued $${numeric.toFixed(2)} refund on #${order._id}.`);
      onClose();
    } catch (err) {
      toast.error(err?.message || "Could not process refund.");
    } finally {
      setIsRefunding(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="refund-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 id="refund-modal-title" className="text-lg font-bold text-gray-900">
            Issue Refund (#{order._id})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close refund dialog"
            className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100"
          >
            <IoMdClose className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
            <p>
              Order Total:{" "}
              <span className="font-bold text-gray-900">
                ${Number(order.totalPrice || 0).toFixed(2)}
              </span>
            </p>
            <p className="mt-1">
              Remaining Refundable:{" "}
              <span className="font-bold text-emerald-700">
                ${maxRefundable.toFixed(2)}
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="refund-amount"
              className="mb-1 block text-xs font-semibold uppercase text-gray-600"
            >
              Refund Amount ($)
            </label>
            <input
              id="refund-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={maxRefundable}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isRefunding}
              className="rounded-xl bg-black px-5 py-2 text-xs font-semibold uppercase text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {isRefunding ? "Processing..." : "Confirm Refund"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OrderManagement() {
  const {
    orders,
    isLoading,
    updateOrderStatus,
    cancelOrder,
    issueOrderRefund,
  } = useOrders();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [refundTarget, setRefundTarget] = useState(null);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "All" && order.status !== statusFilter) return false;
      if (q) {
        const hay = `${order._id} ${order.customerEmail} ${order.shippingAddress?.firstName || ""} ${order.shippingAddress?.lastName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, searchQuery, statusFilter]);

  const handleStatusChange = async (order, nextStatus) => {
    if (nextStatus === order.status) return;
    try {
      if (nextStatus === "Cancelled" && order.status === "Processing") {
        await cancelOrder(order._id, "Cancelled by store administrator");
        toast.success(`Order #${order._id} cancelled and stock restored.`);
      } else {
        await updateOrderStatus(order._id, nextStatus);
        toast.success(`Order #${order._id} updated to ${nextStatus}.`);
      }
    } catch (err) {
      toast.error(err?.message || "Could not update order status.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900">Order Management</h1>
        <p className="mt-1 text-sm text-gray-500">
          Search orders by ID or customer email, update fulfillment status, and
          issue partial or full refunds.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by Order ID or customer email..."
          aria-label="Search orders by ID or customer email"
          className="w-full rounded-xl border border-gray-300 px-4 py-2 text-sm focus:border-black focus:outline-none sm:w-80"
        />

        <div className="flex flex-wrap gap-2">
          {["All", ...STATUS_OPTIONS, "Refunded"].map((status) => (
            <button
              type="button"
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === status
                  ? "border-black bg-black text-white"
                  : "border-gray-200 text-gray-600 hover:border-black"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-sm text-gray-500">
            No orders match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3.5">Order ID</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Escrow</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredOrders.map((order) => {
                  const refunded = Number(order.refundedAmount) || 0;
                  const remainingRefundable =
                    (Number(order.totalPrice) || 0) - refunded;
                  const statusLocked =
                    order.status === "Cancelled" || order.status === "Refunded";

                  return (
                    <tr key={order._id} className="hover:bg-gray-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold">
                        <Link
                          to={`/order/${order._id}`}
                          className="text-blue-600 hover:underline"
                        >
                          #{order._id}
                        </Link>
                      </td>

                      <td className="px-5 py-3.5">
                        <p className="font-medium text-gray-900">
                          {order.customerEmail}
                        </p>
                        <p className="text-xs text-gray-400">
                          {order.shippingAddress?.firstName}{" "}
                          {order.shippingAddress?.lastName}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-gray-600">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5">
                        <p className="font-semibold text-gray-900">
                          ${Number(order.totalPrice || 0).toFixed(2)}
                        </p>
                        {refunded > 0 && (
                          <p className="text-xs text-red-600">
                            Refunded: ${refunded.toFixed(2)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {order.escrow ? (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              order.escrow.status === "disputed"
                                ? "bg-amber-100 text-amber-900"
                                : order.escrow.status === "released"
                                  ? "bg-blue-50 text-blue-800"
                                  : order.escrow.status === "refunded"
                                    ? "bg-red-50 text-red-700"
                                    : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {order.escrow.status}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {statusLocked ? (
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                            {order.status}
                          </span>
                        ) : (
                          <select
                            aria-label={`Status for order ${order._id}`}
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(order, e.target.value)
                            }
                            className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 focus:border-black focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option
                                key={status}
                                value={status}
                                disabled={
                                  status === "Cancelled" &&
                                  order.status !== "Processing"
                                }
                              >
                                {status}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/order/${order._id}`}
                            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-black"
                          >
                            View
                          </Link>
                          {order.isPaid &&
                            order.status !== "Cancelled" &&
                            remainingRefundable > 0.01 && (
                              <button
                                type="button"
                                onClick={() => setRefundTarget(order)}
                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                Refund
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RefundModal
        key={refundTarget?._id || "no-refund"}
        order={refundTarget}
        onClose={() => setRefundTarget(null)}
        onConfirmRefund={issueOrderRefund}
      />
    </div>
  );
}
