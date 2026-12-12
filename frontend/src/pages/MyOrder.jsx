import { useMemo, useState } from "react";
import { HiOutlineArrowPath } from "react-icons/hi2";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/authContext";
import { useCart } from "../context/cartContext";
import { useOrders } from "../context/orderContext";
import { useProducts } from "../context/productContext";
import { reorderOrderItems } from "../utils/reorderHelpers";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
const STATUS_BADGES = {
  Processing: "bg-blue-50 text-blue-700 border-blue-200",
  Shipped: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Cancelled: "bg-red-50 text-red-700 border-red-200",
  Refunded: "bg-gray-100 text-gray-700 border-gray-300",
};

const FILTER_TABS = ["All", "Processing", "Shipped", "Delivered", "Cancelled"];

export default function MyOrder() {
  useDocumentMeta({
    title: "My Orders",
    description:
      "Track, reorder, and manage your Rabbit Store orders.",
    noIndex: true,
  });

  const navigate = useNavigate();
  const { user } = useAuth();
  const { orders, isLoading } = useOrders();
  const { publishedProducts } = useProducts();
  const { addItem, openDrawer } = useCart();

  const [statusFilter, setStatusFilter] = useState("All");
  const [searchId, setSearchId] = useState("");

  const userEmail = user?.email;

  const userOrders = useMemo(() => {
    if (!userEmail) return [];
    const emailLower = userEmail.toLowerCase();
    return orders.filter(
      (order) => order.customerEmail?.toLowerCase() === emailLower,
    );
  }, [orders, userEmail]);

  const filteredOrders = useMemo(() => {
    const query = searchId.trim().toLowerCase();
    return userOrders.filter((order) => {
      if (statusFilter !== "All" && order.status !== statusFilter) return false;
      if (query && !order._id.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [userOrders, statusFilter, searchId]);

  const handleReorder = (event, order) => {
    event.stopPropagation();
    const { addedCount, skippedItems } = reorderOrderItems(
      order,
      publishedProducts,
      addItem,
    );

    if (addedCount > 0) {
      toast.success(`Added ${addedCount} item(s) from #${order._id} to cart.`);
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

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track shipments, download invoices, reorder favorites, or manage
            returns.
          </p>
        </div>

        {userOrders.length > 0 && (
          <input
            type="text"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="Search by Order ID..."
            aria-label="Search orders by ID"
            className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm focus:border-black focus:outline-none sm:w-56"
          />
        )}
      </div>

      {userOrders.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab
                  ? "border-black bg-black text-white"
                  : "border-gray-200 bg-white text-gray-600 hover:border-black"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex w-full flex-col items-center justify-center rounded-2xl border border-gray-100 bg-white py-20 shadow-sm">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-black" />
          <p className="text-sm text-gray-500">Fetching your order history...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center shadow-sm">
          <p className="text-lg font-medium text-gray-600">
            {userOrders.length === 0
              ? "No orders placed yet"
              : "No orders match this filter"}
          </p>
          <p className="mt-1 text-sm text-gray-400">
            {userOrders.length === 0
              ? "Start exploring our collections to place your first order."
              : "Try selecting another status filter or clearing search."}
          </p>
          {userOrders.length === 0 && (
            <Link
              to="/collections/all"
              className="mt-5 inline-block rounded-full bg-black px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gray-800"
            >
              Shop Collections
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm text-gray-500">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="px-6 py-4">Items</th>
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Payment</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredOrders.map((order) => {
                  const firstItem = order.orderItems?.[0];
                  const itemCount = (order.orderItems || []).reduce(
                    (sum, item) => sum + (item.quantity || 1),
                    0,
                  );
                  const badgeStyle =
                    STATUS_BADGES[order.status] ||
                    "bg-gray-100 text-gray-700 border-gray-200";

                  return (
                    <tr
                      key={order._id}
                      onClick={() => navigate(`/order/${order._id}`)}
                      className="cursor-pointer transition-colors hover:bg-gray-50/70"
                    >
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-3">
                          {firstItem?.image && (
                            <img
                              loading="lazy"
                              decoding="async"
                              src={firstItem.image}
                              alt={firstItem.name}
                              className="h-12 w-12 shrink-0 rounded-xl border border-gray-100 bg-gray-50 object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="max-w-44 truncate font-medium text-gray-900">
                              {firstItem?.name || "Order Items"}
                            </p>
                            <p className="text-xs text-gray-400">
                              {itemCount} {itemCount === 1 ? "item" : "items"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 font-mono text-xs text-gray-500">
                        #{order._id}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                        {new Date(order.createdAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}
                        >
                          {order.status}
                        </span>
                        {order.diasporaOrder?.enabled && (
                          <span className="ml-1.5 inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                            Diaspora USD
                          </span>
                        )}
                        {order.returnRequest && (
                          <span className="ml-1.5 inline-flex rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                            RMA
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4">
                        {order.isPaid ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-100 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 font-semibold text-gray-900">
                        ${Number(order.totalPrice || 0).toFixed(2)}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => handleReorder(e, order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-800 transition hover:border-black hover:bg-black hover:text-white"
                        >
                          <HiOutlineArrowPath className="h-3.5 w-3.5" />
                          Reorder
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
