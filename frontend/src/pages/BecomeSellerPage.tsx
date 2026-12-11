import { useMemo, useState } from "react";
import {
  HiOutlineBuildingStorefront,
  HiOutlineCheckBadge,
  HiOutlineExclamationTriangle,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/authContext.ts";
import { MARKETPLACE_LOCATIONS } from "../data/locations.ts";
import {
  useMySellerProfileQuery,
  useSellerMutations,
} from "../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../hooks/useDocumentMeta.js";
import type {
  PayoutMethodType,
  SellerAccountType,
  SellerProfile,
  SellerVerificationStatus,
} from "../types/seller.ts";

const STATUS_META: Record<
  SellerVerificationStatus,
  { label: string; badgeClass: string; summary: string }
> = {
  draft: {
    label: "Draft Profile",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-800",
    summary: "Complete your payout setup and submit for verification to go live.",
  },
  pending_review: {
    label: "Pending Review",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
    summary: "Our verification team is reviewing your identity and payout details.",
  },
  verified: {
    label: "Verified Seller",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
    summary: "Your store is verified across Rabbit Marketplace and ready to list.",
  },
  rejected: {
    label: "Verification Returned",
    badgeClass: "border-red-300 bg-red-50 text-red-800",
    summary: "Review the reason below, update your details, and resubmit.",
  },
};

function BecomeSellerForm({
  userId,
  userName,
  existingProfile,
}: {
  userId: string;
  userName: string;
  existingProfile: SellerProfile | null;
}) {
  const navigate = useNavigate();
  const { applyMutation, verificationMutation } = useSellerMutations();

  const [accountType, setAccountType] = useState<SellerAccountType>(
    existingProfile?.accountType || "individual",
  );
  const [storeName, setStoreName] = useState(
    existingProfile?.storeName || "",
  );
  const [tagline, setTagline] = useState(existingProfile?.tagline || "");
  const [bio, setBio] = useState(existingProfile?.bio || "");
  const [businessTin, setBusinessTin] = useState(
    existingProfile?.businessTin || "",
  );
  const [city, setCity] = useState(existingProfile?.city || "Addis Ababa");
  const [phone, setPhone] = useState(existingProfile?.phone || "+251-911-");
  const [payoutType, setPayoutType] = useState<PayoutMethodType>(
    existingProfile?.payoutMethod?.type || "telebirr",
  );
  const [accountName, setAccountName] = useState(
    existingProfile?.payoutMethod?.accountName || userName,
  );
  const [accountNumber, setAccountNumber] = useState(
    existingProfile?.payoutMethod?.accountNumber || "",
  );
  const [bankName, setBankName] = useState(
    existingProfile?.payoutMethod?.bankName || "Commercial Bank of Ethiopia",
  );

  const previewSlug = useMemo(
    () =>
      (storeName || "your-store")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, ""),
    [storeName],
  );

  const handleSaveOrSubmit = async (submitForReview: boolean) => {
    try {
      const saved = await applyMutation.mutateAsync({
        userId,
        ownerName: userName,
        storeName,
        accountType,
        businessTin: accountType === "business" ? businessTin : undefined,
        bio,
        tagline,
        city,
        phone,
        payoutMethod: {
          type: payoutType,
          accountName,
          accountNumber,
          bankName: payoutType === "bank" ? bankName : undefined,
        },
        submitForReview,
      });

      toast.success(
        submitForReview
          ? `${saved.storeName} submitted for verification!`
          : "Seller application draft saved.",
      );
    } catch (err) {
      toast.error((err as Error).message || "Could not save seller application.");
    }
  };

  const handleSimulateVerification = async (status: SellerVerificationStatus) => {
    if (!existingProfile) return;
    try {
      const updated = await verificationMutation.mutateAsync({
        sellerId: existingProfile._id,
        status,
        reason:
          status === "rejected"
            ? "TIN / ID photo unclear — please confirm details and resubmit."
            : "Identity and Telebirr/CBE payout verified cleanly.",
      });
      toast.success(`Store status updated to "${updated.verificationStatus}".`);
    } catch (err) {
      toast.error((err as Error).message || "Could not update status.");
    }
  };

  const currentStatus = existingProfile?.verificationStatus;
  const statusMeta = currentStatus ? STATUS_META[currentStatus] : null;

  return (
    <div className="space-y-8">
      {existingProfile && statusMeta && (
        <section
          aria-label="Verification status"
          className={`rounded-3xl border p-6 ${statusMeta.badgeClass}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                {currentStatus === "verified" ? (
                  <HiOutlineCheckBadge className="h-6 w-6" />
                ) : (
                  <HiOutlineExclamationTriangle className="h-6 w-6" />
                )}
                <h2 className="text-lg font-black">{statusMeta.label}</h2>
              </div>
              <p className="mt-1 text-sm opacity-90">{statusMeta.summary}</p>
              {existingProfile.verificationReason && (
                <p className="mt-2 rounded-lg bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-800">
                  Reviewer Note: {existingProfile.verificationReason}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/seller/dashboard")}
                className="rounded-xl bg-black px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800"
              >
                Open Seller Dashboard
              </button>
              <Link
                to={`/store/${existingProfile.slug}`}
                className="rounded-xl border border-black/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-900 hover:border-black"
              >
                View Storefront
              </Link>
            </div>
          </div>

          {/* Interactive Portfolio Verification Controls */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/10 pt-3 text-xs">
            <span className="font-semibold opacity-75">
              Demo Verification Controls:
            </span>
            {(["pending_review", "verified", "rejected"] as const).map(
              (target) => (
                <button
                  key={target}
                  type="button"
                  disabled={
                    verificationMutation.isPending || currentStatus === target
                  }
                  onClick={() => handleSimulateVerification(target)}
                  className="rounded-lg border border-black/20 bg-white/90 px-2.5 py-1 font-semibold capitalize text-slate-900 hover:bg-white disabled:opacity-40"
                >
                  Mark {target.replace("_", " ")}
                </button>
              ),
            )}
          </div>
        </section>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSaveOrSubmit(true);
        }}
        className="space-y-8 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {/* Account Type */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Account Type
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {(
              [
                {
                  value: "individual",
                  title: "Individual Seller or Tradesperson",
                  desc: "Sell phones, cars, apparel, or personal plumbing/home services under your name.",
                },
                {
                  value: "business",
                  title: "Registered Business / Shop",
                  desc: "Showroom, boutique, or dealership with trade registration and team SLA.",
                },
              ] as const
            ).map((opt) => {
              const active = accountType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAccountType(opt.value)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-black bg-slate-900 text-white shadow-sm"
                      : "border-gray-200 bg-slate-50/70 text-slate-900 hover:border-black"
                  }`}
                >
                  <p className="text-sm font-bold">{opt.title}</p>
                  <p className="mt-1 text-xs opacity-80">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Store Profile */}
        <div className="grid gap-5 border-t border-gray-100 pt-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              2. Storefront Identity & Pickup City
            </p>
          </div>

          <div>
            <label
              htmlFor="seller-store-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Store / Business Name
            </label>
            <input
              id="seller-store-name"
              type="text"
              required
              value={storeName}
              onChange={(event) => setStoreName(event.target.value)}
              placeholder="e.g., Bole Digital Goods"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Public Store URL:{" "}
              <code className="font-mono text-slate-800">
                /store/{previewSlug}
              </code>
            </p>
          </div>

          <div>
            <label
              htmlFor="seller-tagline"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Tagline (optional)
            </label>
            <input
              id="seller-tagline"
              type="text"
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              placeholder="e.g., Same-Day Delivery in Addis Ababa"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="seller-city"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Pickup / Service City
            </label>
            <select
              id="seller-city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
            >
              {MARKETPLACE_LOCATIONS.filter((loc) => loc.slug !== "all").map(
                (loc) => (
                  <option key={loc.slug} value={loc.slug}>
                    {loc.label}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="seller-phone"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Merchant Contact Phone
            </label>
            <input
              id="seller-phone"
              type="tel"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
            />
          </div>

          {accountType === "business" && (
            <div className="sm:col-span-2">
              <label
                htmlFor="seller-tin"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Business TIN / Trade License Number
              </label>
              <input
                id="seller-tin"
                type="text"
                required
                value={businessTin}
                onChange={(event) => setBusinessTin(event.target.value)}
                placeholder="e.g., ET-004918273"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label
              htmlFor="seller-bio"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Storefront Bio & Guarantee
            </label>
            <textarea
              id="seller-bio"
              rows={3}
              required
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Tell buyers what you sell or service, warranty terms, and pickup availability..."
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
            />
          </div>
        </div>

        {/* Payout Method */}
        <div className="space-y-4 border-t border-gray-100 pt-6">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            3. Ethiopian Payout Account
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "telebirr", label: "Telebirr Mobile Wallet" },
                { id: "cbe", label: "CBE Birr" },
                { id: "bank", label: "Commercial Bank Transfer" },
              ] as const
            ).map((method) => (
              <button
                key={method.id}
                type="button"
                aria-pressed={payoutType === method.id}
                onClick={() => setPayoutType(method.id)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  payoutType === method.id
                    ? "border-black bg-black text-white"
                    : "border-gray-300 bg-white text-slate-700 hover:border-black"
                }`}
              >
                {method.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="payout-holder"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Account Holder Name
              </label>
              <input
                id="payout-holder"
                type="text"
                required
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="payout-number"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                {payoutType === "telebirr"
                  ? "Telebirr Phone Number"
                  : "Account Number"}
              </label>
              <input
                id="payout-number"
                type="text"
                required
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                placeholder={
                  payoutType === "telebirr" ? "+251911223344" : "1000294810293"
                }
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
              />
            </div>

            {payoutType === "bank" && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="payout-bank"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Bank Name
                </label>
                <input
                  id="payout-bank"
                  type="text"
                  required
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-6">
          <button
            type="button"
            disabled={applyMutation.isPending}
            onClick={() => void handleSaveOrSubmit(false)}
            className="rounded-2xl border border-gray-300 px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-800 transition hover:border-black disabled:opacity-50"
          >
            Save as Draft
          </button>
          <button
            type="submit"
            disabled={applyMutation.isPending}
            className="rounded-2xl bg-black px-6 py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {applyMutation.isPending
              ? "Submitting..."
              : existingProfile
                ? "Update & Submit for Verification"
                : "Submit for Verification"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function BecomeSellerPage() {
  useDocumentMeta({
    title: "Become a Seller",
    description:
      "Open a verified storefront on Rabbit Marketplace with Telebirr, CBE, or bank payouts.",
  });

  const { user, isAuthenticated, login } = useAuth();
  const sellerQuery = useMySellerProfileQuery(user?._id);

  const handleQuickDemoSignIn = async () => {
    try {
      await login({ email: "guest@example.com", password: "password123" });
      toast.success("Signed in as Guest Shopper — complete your seller application below.");
    } catch (err) {
      toast.error((err as Error).message || "Demo sign-in failed.");
    }
  };

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
              <HiOutlineBuildingStorefront className="h-4 w-4" />
              Seller Onboarding
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Sell Goods & Services on Rabbit Marketplace
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Create an individual or business storefront, accept managed cart
              checkout orders, receive direct offers, or schedule paid service
              bookings with Telebirr & CBE payouts.
            </p>
          </div>
        </div>

        {!isAuthenticated || !user ? (
          <div className="rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm">
            <HiOutlineSparkles className="mx-auto h-10 w-10 text-rabbit-red" />
            <h2 className="mt-3 text-xl font-bold text-slate-900">
              Sign in to register your storefront
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your seller profile, payouts, and inventory stay linked to your
              Rabbit account.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleQuickDemoSignIn()}
                className="rounded-2xl bg-black px-5 py-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800"
              >
                Continue with Demo Customer Account
              </button>
              <Link
                to="/login"
                className="rounded-2xl border border-gray-300 px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-900 hover:border-black"
              >
                Sign In / Register
              </Link>
            </div>
          </div>
        ) : sellerQuery.isPending ? (
          <div className="h-64 animate-pulse rounded-3xl bg-white" />
        ) : (
          <BecomeSellerForm
            key={sellerQuery.data?._id || user._id}
            userId={user._id}
            userName={user.name}
            existingProfile={sellerQuery.data ?? null}
          />
        )}
      </div>
    </div>
  );
}
