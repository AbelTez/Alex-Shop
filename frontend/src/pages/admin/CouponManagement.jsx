import { useCallback, useEffect, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import { toast } from "sonner";
import * as couponsApi from "../../api/couponsApi";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../../api/mockClient";

export default function CouponManagement() {
  const [coupons, setCoupons] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    code: "",
    type: "percent",
    value: "15",
    minSubtotal: "0",
    expiresAt: "2027-12-31",
  });
  const [isCreating, setIsCreating] = useState(false);

  const loadCoupons = useCallback((delayMs = 0) => {
    return couponsApi
      .getCoupons({ delayMs })
      .then((list) => {
        setCoupons(list);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    couponsApi
      .getCoupons({ delayMs: 120, signal: controller.signal })
      .then((list) => {
        if (!active) return;
        setCoupons(list);
        setIsLoading(false);
      })
      .catch(() => {
        if (active) setIsLoading(false);
      });

    const handleSync = () => void loadCoupons(0);
    const handleStorage = (e) => {
      if (e.key === API_STORAGE_KEYS.COUPONS) handleSync();
    };
    const handleInTab = (e) => {
      if (e.detail?.key === API_STORAGE_KEYS.COUPONS) handleSync();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, [loadCoupons]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setIsCreating(true);
    try {
      await couponsApi.createCoupon({
        code: formData.code,
        type: formData.type,
        value:
          formData.type === "free_shipping" ? 0 : Number(formData.value) || 0,
        minSubtotal: Math.max(0, Number(formData.minSubtotal) || 0),
        expiresAt: new Date(`${formData.expiresAt}T23:59:59.000Z`).toISOString(),
      });
      setFormData({
        code: "",
        type: "percent",
        value: "15",
        minSubtotal: "0",
        expiresAt: "2027-12-31",
      });
      toast.success("Promo code created!");
    } catch (err) {
      toast.error(err?.message || "Could not create promo code.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await couponsApi.toggleCoupon(coupon._id);
      toast.success(
        `${coupon.code} is now ${coupon.active ? "inactive" : "active"}.`,
      );
    } catch (err) {
      toast.error(err?.message || "Could not toggle promo code.");
    }
  };

  const handleDelete = async (coupon) => {
    try {
      await couponsApi.deleteCoupon(coupon._id);
      toast.info(`Deleted ${coupon.code}.`);
    } catch (err) {
      toast.error(err?.message || "Could not delete promo code.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-black text-gray-900">
          Promo & Coupon Management
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Create and manage discount codes active in CartDrawer and Checkout.
        </p>
      </div>

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs"
      >
        <h2 className="mb-4 text-base font-bold text-gray-900">
          Create Promo Code
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            required
            placeholder="Code (e.g. WINTER25)"
            aria-label="Coupon code"
            value={formData.code}
            onChange={(e) =>
              setFormData({ ...formData, code: e.target.value.toUpperCase() })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 font-mono text-sm uppercase focus:border-black focus:outline-none"
          />

          <select
            aria-label="Discount type"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            className="rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          >
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed ($)</option>
            <option value="free_shipping">Free Shipping</option>
          </select>

          <input
            type="number"
            min="0"
            disabled={formData.type === "free_shipping"}
            placeholder="Value"
            aria-label="Discount value"
            value={formData.value}
            onChange={(e) =>
              setFormData({ ...formData, value: e.target.value })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none disabled:bg-gray-100"
          />

          <input
            type="number"
            min="0"
            placeholder="Min Subtotal ($)"
            aria-label="Minimum order subtotal"
            value={formData.minSubtotal}
            onChange={(e) =>
              setFormData({ ...formData, minSubtotal: e.target.value })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          />

          <input
            type="date"
            required
            aria-label="Expiration date"
            value={formData.expiresAt}
            onChange={(e) =>
              setFormData({ ...formData, expiresAt: e.target.value })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          />

          <button
            type="submit"
            disabled={isCreating}
            className="rounded-xl bg-black px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {isCreating ? "Saving..." : "Create"}
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading coupons...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Discount</th>
                  <th className="px-5 py-3.5">Min Order</th>
                  <th className="px-5 py-3.5">Expires</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {coupons.map((coupon) => (
                  <tr key={coupon._id} className="hover:bg-gray-50/70">
                    <td className="px-5 py-3.5 font-mono text-sm font-bold text-gray-900">
                      {coupon.code}
                    </td>
                    <td className="px-5 py-3.5 text-gray-700">
                      {coupon.type === "percent"
                        ? `${coupon.value}% off`
                        : coupon.type === "fixed"
                          ? `$${Number(coupon.value).toFixed(2)} off`
                          : "Free Standard Shipping"}
                    </td>
                    <td className="px-5 py-3.5 text-gray-600">
                      ${Number(coupon.minSubtotal || 0).toFixed(2)}
                    </td>
                    <td className="px-5 py-3.5 text-gray-600">
                      {new Date(coupon.expiresAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(coupon)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          coupon.active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-gray-300 bg-gray-100 text-gray-600"
                        }`}
                      >
                        {coupon.active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(coupon)}
                        aria-label={`Delete coupon ${coupon.code}`}
                        className="rounded-lg border border-gray-200 p-2 text-red-500 hover:border-red-300 hover:bg-red-50"
                      >
                        <FiTrash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
