import { useState } from "react";
import { FaStar } from "react-icons/fa";
import {
  HiOutlineCalendarDays,
  HiOutlineCheckBadge,
  HiOutlineClock,
  HiOutlineMapPin,
} from "react-icons/hi2";
import { Link, useParams } from "react-router-dom";
import ProductGrid from "../components/Product/ProductGrid";
import { useMarketplace } from "../context/marketplaceContext.ts";
import { usePublicStorefrontQuery } from "../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../hooks/useDocumentMeta.js";

type StorefrontTab = "goods" | "services" | "reviews";

/**
 * Public seller storefront at `/store/:slug` presenting cover art, seller
 * verification state, reputation metrics, and Goods / Services / Reviews tabs.
 */
export default function StorefrontPage() {
  const { slug } = useParams();
  const { formatPrice, formatDate, locale } = useMarketplace();
  const storeQuery = usePublicStorefrontQuery(slug);
  const [activeTab, setActiveTab] = useState<StorefrontTab>("goods");

  const seller = storeQuery.data?.seller;
  useDocumentMeta({
    title: seller ? `${seller.storeName} Storefront` : "Seller Storefront",
    description: seller?.bio?.slice(0, 160),
  });

  if (storeQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-80 animate-pulse rounded-3xl bg-gray-100" />
      </div>
    );
  }

  if (!storeQuery.data || !seller) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Store not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          This storefront may not exist or has been deactivated.
        </p>
        <Link
          to="/collections/all"
          className="mt-6 inline-block rounded-full bg-black px-6 py-2.5 text-xs font-bold uppercase text-white"
        >
          Browse Marketplace
        </Link>
      </div>
    );
  }

  const { goods, services, reviews, ordersCompleted } = storeQuery.data;

  return (
    <div className="bg-[#f8f8f8] pb-16">
      {/* Cover Banner */}
      <div className="relative h-56 w-full overflow-hidden bg-slate-900 sm:h-72">
        <img
          src={seller.coverImageUrl}
          alt={`${seller.storeName} cover`}
          className="h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      </div>

      {/* Storefront Header Card */}
      <div className="mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl border border-gray-200 bg-white p-6 shadow-md sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-3xl font-black tracking-tight text-slate-900">
                  {seller.storeName}
                </h1>
                {seller.verificationStatus === "verified" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <HiOutlineCheckBadge className="h-4 w-4" />
                    Verified Seller
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                    {seller.verificationStatus.replace("_", " ")}
                  </span>
                )}
                {seller.planTier === "pro" && (
                  <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">
                    Merchant Pro
                  </span>
                )}
              </div>

              {seller.tagline && (
                <p className="mt-1 text-sm font-semibold text-rabbit-red">
                  {seller.tagline}
                </p>
              )}

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {seller.bio}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <HiOutlineMapPin className="h-4 w-4 text-slate-400" />
                  {seller.subCity ? `${seller.subCity}, ` : ""}
                  {seller.city}
                </span>
                <span className="inline-flex items-center gap-1">
                  <HiOutlineClock className="h-4 w-4 text-slate-400" />
                  {seller.responseTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <HiOutlineCalendarDays className="h-4 w-4 text-slate-400" />
                  Member since{" "}
                  {locale === "am"
                    ? formatDate(seller.joinedAt)
                    : new Date(seller.joinedAt).toLocaleDateString("en-US", {
                        month: "short",
                        year: "numeric",
                      })}
                </span>
              </div>
            </div>

            {/* Store Reputation Summary */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-gray-100 bg-slate-50 p-4 text-center">
              <div>
                <p className="flex items-center justify-center gap-1 text-lg font-black text-slate-900">
                  <FaStar className="h-4 w-4 text-amber-400" />
                  {seller.rating.toFixed(1)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {seller.numReviews} ratings
                </p>
              </div>
              <div className="border-x border-gray-200 px-3">
                <p className="text-lg font-black text-slate-900">
                  {goods.length + services.length}
                </p>
                <p className="text-[11px] text-slate-500">Listings</p>
              </div>
              <div>
                <p className="text-lg font-black text-slate-900">
                  {ordersCompleted}
                </p>
                <p className="text-[11px] text-slate-500">Orders</p>
              </div>
            </div>
          </div>

          {/* Storefront Tabs */}
          <div
            role="tablist"
            aria-label="Storefront inventory tabs"
            className="mt-8 flex flex-wrap gap-2 border-t border-gray-100 pt-5"
          >
            {(
              [
                { id: "goods", label: `Goods (${goods.length})` },
                { id: "services", label: `Services (${services.length})` },
                { id: "reviews", label: `Reviews (${reviews.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${
                  activeTab === tab.id
                    ? "bg-black text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Panels */}
        <div className="mt-8">
          {activeTab === "goods" && (
            <div>
              {goods.length === 0 ? (
                <div className="rounded-3xl border border-gray-200 bg-white py-14 text-center text-sm text-slate-500">
                  This seller has no physical goods listed right now.
                </div>
              ) : (
                <ProductGrid products={goods} />
              )}
            </div>
          )}

          {activeTab === "services" && (
            <div>
              {services.length === 0 ? (
                <div className="rounded-3xl border border-gray-200 bg-white py-14 text-center text-sm text-slate-500">
                  No bookable services listed by this store.
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {services.map((svc) => (
                    <article
                      key={svc._id}
                      className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <span className="inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                          Bookable Service
                        </span>
                        <h3 className="mt-3 text-lg font-bold text-slate-900">
                          {svc.name}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {svc.description}
                        </p>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                        <span className="text-base font-black text-slate-900">
                          {svc.fulfillmentType === "booking"
                            ? `${formatPrice(svc.price, svc.currency || "USD")}${svc.pricingModel === "hourly" ? "/hr" : ""}`
                            : ""}
                        </span>
                        <Link
                          to={`/product/${svc._id}`}
                          className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-blue-800"
                        >
                          Select Time Slot
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="rounded-3xl border border-gray-200 bg-white p-6">
              {reviews.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No customer reviews recorded for this store&apos;s listings yet.
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {reviews.map((rev) => (
                    <div key={rev._id} className="py-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-900">{rev.title}</p>
                        <span className="text-xs font-bold text-amber-600">
                          ★ {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {rev.comment}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        By {rev.userName} ·{" "}
                        {rev.verifiedPurchase ? "Verified Purchase · " : ""}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
