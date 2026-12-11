import { useEffect, useState } from "react";
import { HiOutlineBellAlert, HiOutlineCheckCircle } from "react-icons/hi2";
import { toast } from "sonner";
import * as productsApi from "../../api/productsApi";

export default function BackInStockNotify({
  sku,
  productName,
  color,
  size,
}) {
  const [savedEmail, setSavedEmail] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    productsApi
      .getRestockAlert(sku, { signal: controller.signal })
      .then((record) => {
        if (!active || !record?.email) return;
        setSavedEmail(record.email);
        setEmailInput(record.email);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [sku]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const record = await productsApi.subscribeRestockAlert(sku, trimmed);
      setSavedEmail(record.email);
      toast.success(
        `We will notify ${record.email} when ${productName} (${color} / ${size}) is back in stock.`,
      );
    } catch (err) {
      setError(err?.message || "Could not save restock alert.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setIsSubmitting(true);
    try {
      await productsApi.cancelRestockAlert(sku);
      setSavedEmail("");
      setEmailInput("");
      toast.info("Restock alert removed.");
    } catch (err) {
      toast.error(err?.message || "Could not remove restock alert.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (savedEmail) {
    return (
      <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <div className="flex items-start gap-3">
          <HiOutlineCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="flex-1">
            <p className="font-semibold">Restock alert active</p>
            <p className="mt-0.5 text-emerald-700">
              We&apos;ll email <span className="font-medium">{savedEmail}</span>{" "}
              as soon as <span className="font-medium">{color} / {size}</span>{" "}
              returns.
            </p>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRemove}
              className="mt-2 text-xs font-semibold underline hover:text-emerald-950 disabled:opacity-50"
            >
              Cancel alert
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
        <HiOutlineBellAlert className="h-4 w-4 text-amber-600" />
        <span>Notify me when {color} / {size} is back in stock</span>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={emailInput}
          onChange={(event) => {
            setEmailInput(event.target.value);
            if (error) setError("");
          }}
          placeholder="Enter your email address"
          aria-label="Email for restock notification"
          className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm focus:border-black focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-black px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
        >
          {isSubmitting ? "Saving..." : "Notify Me"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
    </form>
  );
}
