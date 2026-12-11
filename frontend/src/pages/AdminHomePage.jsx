import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../api/mockClient";
import * as productsApi from "../api/productsApi";
import { useOrders } from "../context/orderContext";
import { useProducts } from "../context/productContext";
import { computeAdminMetrics } from "../utils/adminHelpers";

export default function AdminHomePage() {
  const { products, isLoading: isProductsLoading } = useProducts();
  const { orders, isLoading: isOrdersLoading } = useOrders();
  const [inventoryLogs, setInventoryLogs] = useState([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadLogs = (delayMs, signal) =>
      productsApi
        .getInventoryLogs({ delayMs, signal })
        .then((logs) => {
          if (active) setInventoryLogs(logs);
        })
        .catch(() => {});

    void loadLogs(100, controller.signal);

    const handleSync = () => void loadLogs(0);
    const handleStorage = (e) => {
      if (e.key === API_STORAGE_KEYS.INVENTORY_LOGS) handleSync();
    };
    const handleInTab = (e) => {
      if (e.detail?.key === API_STORAGE_KEYS.INVENTORY_LOGS) handleSync();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, []);

  const metrics = useMemo(
    () => computeAdminMetrics(products, orders, 5),
    [products, orders],
  );

  const isLoading = isProductsLoading || isOrdersLoading;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-gray-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Real-time storefront overview, inventory alerts, and recent activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/products/new"
            className="rounded-xl bg-black px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800"
          >
            + New Product
          </Link>
          <Link
            to="/admin/orders"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-800 transition hover:border-black"
          >
            Manage Orders
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-gray-100 bg-white p-6"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Net Revenue
            </p>
            <p className="mt-2 text-3xl font-black text-gray-900">
              ${metrics.totalRevenue.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Excludes cancelled & refunded amounts
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Total Orders
            </p>
            <p className="mt-2 text-3xl font-black text-gray-900">
              {metrics.totalOrders}
            </p>
            <Link
              to="/admin/orders"
              className="mt-1 inline-block text-xs font-semibold text-blue-600 hover:underline"
            >
              {metrics.pendingOrdersCount} processing →
            </Link>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Catalog Products
            </p>
            <p className="mt-2 text-3xl font-black text-gray-900">
              {metrics.totalProducts}
            </p>
            <Link
              to="/admin/products"
              className="mt-1 inline-block text-xs font-semibold text-blue-600 hover:underline"
            >
              {metrics.publishedCount} published · {metrics.draftCount} draft →
            </Link>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Low / Zero Stock SKUs
            </p>
            <p
              className={`mt-2 text-3xl font-black ${
                metrics.lowStockVariants.length > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            >
              {metrics.lowStockVariants.length}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Variants with ≤ 5 units remaining
            </p>
          </div>
        </div>
      )}

      {/* Low Stock Alerts + Recent Orders */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Low Stock Table */}
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
          <div className="border-b border-gray-100 px-6 py-4">
            <h2 className="text-base font-bold text-gray-900">
              Low Stock Alerts
            </h2>
          </div>
          {metrics.lowStockVariants.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">
              All variants are well stocked.
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">SKU</th>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Stock</th>
                    <th className="px-5 py-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {metrics.lowStockVariants.slice(0, 12).map((row) => (
                    <tr key={row.sku} className="hover:bg-gray-50">
                      <td className="px-5 py-3 font-mono text-xs text-gray-500">
                        {row.sku}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-900">
                          {row.productName}
                        </p>
                        <p className="text-xs text-gray-400">
                          {row.color} / {row.size}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            row.stock === 0
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {row.stock === 0 ? "Sold out" : `${row.stock} left`}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          to={`/admin/products/${row.productId}/edit`}
                          className="text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Restock
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Orders Table */}
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-base font-bold text-gray-900">Recent Orders</h2>
            <Link
              to="/admin/orders"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View all
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Total</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.slice(0, 6).map((order) => (
                    <tr key={order._id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-gray-900">
                        #{order._id}
                      </td>
                      <td className="max-w-40 truncate px-5 py-3 text-gray-600">
                        {order.customerEmail}
                      </td>
                      <td className="px-5 py-3 font-semibold text-gray-900">
                        ${Number(order.totalPrice || 0).toFixed(2)}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Inventory Adjustment Audit Log */}
      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-base font-bold text-gray-900">
            Inventory Adjustment Log
          </h2>
          <p className="text-xs text-gray-500">
            Tracks orders placed, cancellations, product creation, and manual
            stock updates.
          </p>
        </div>

        {inventoryLogs.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            No inventory adjustments recorded in this session yet.
          </p>
        ) : (
          <div className="max-h-72 overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Delta</th>
                  <th className="px-5 py-3">Stock Change</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {inventoryLogs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-gray-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-medium text-gray-900">
                      {log.productName}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-500">
                      {log.sku}
                    </td>
                    <td
                      className={`px-5 py-3 font-mono text-xs font-bold ${
                        log.delta >= 0 ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {log.delta > 0 ? `+${log.delta}` : log.delta}
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-600">
                      {typeof log.previousStock === "number"
                        ? `${log.previousStock} → ${log.newStock}`
                        : "Initial"}
                    </td>
                    <td className="px-5 py-3 text-xs capitalize text-gray-600">
                      {String(log.reason || "").replace(/_/g, " ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
