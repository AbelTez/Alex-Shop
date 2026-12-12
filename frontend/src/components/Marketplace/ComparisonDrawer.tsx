import { useMemo } from "react";
import { FaStar } from "react-icons/fa";
import {
  HiOutlineCheckBadge,
  HiOutlineMapPin,
  HiOutlineScale,
  HiOutlineTrophy,
} from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { Link } from "react-router-dom";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { useProducts } from "../../context/productContext.ts";
import { formatListingLocation } from "../../data/locations.ts";
import { useModalBehavior } from "../../hooks/useModalBehavior.ts";
import { evaluateComparisonMatrix } from "../../utils/comparisonMath.ts";
import {
  getFulfillmentMeta,
  getListingDisplayImages,
  getListingPriceRange,
} from "../../utils/listingHelpers.ts";

/**
 * Floating comparison tray and side-by-side goods specification comparison modal
 * driven cleanly by the category attribute schema registry.
 */
export default function ComparisonDrawer() {
  const {
    compareListings,
    isCompareOpen,
    openCompare,
    closeCompare,
    removeFromCompare,
    clearCompare,
    formatPrice,
  } = useMarketplace();

  const { publishedListings } = useProducts();

  const dialogRef = useModalBehavior<HTMLDivElement>({
    isOpen: isCompareOpen,
    onClose: closeCompare,
  });

  const analysis = useMemo(
    () =>
      evaluateComparisonMatrix(
        compareListings,
        publishedListings,
        "Ethiopia",
      ),
    [compareListings, publishedListings],
  );

  if (compareListings.length === 0) return null;

  return (
    <>
      {/* Persistent Bottom Comparison Bar */}
      {!isCompareOpen && (
        <div
          role="region"
          aria-label="Goods comparison tray"
          className="fixed bottom-4 left-1/2 z-40 flex w-[94%] max-w-3xl -translate-x-1/2 items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-3 text-white shadow-xl"
        >
          <div className="flex min-w-0 items-center gap-3">
            <HiOutlineScale className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="flex items-center gap-2 overflow-x-auto">
              {compareListings.map((item) => {
                const thumb = getListingDisplayImages(item)[0];
                return (
                  <div
                    key={item._id}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-2 py-1 text-xs"
                  >
                    <img
                      src={thumb?.url}
                      alt={item.name}
                      className="h-6 w-6 rounded object-cover"
                    />
                    <span className="max-w-28 truncate font-medium">
                      {item.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCompare(item._id)}
                      aria-label={`Remove ${item.name} from compare`}
                      className="rounded p-0.5 text-slate-300 hover:bg-white/20 hover:text-white"
                    >
                      <IoMdClose className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={clearCompare}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={openCompare}
              className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-slate-900 transition hover:bg-slate-100"
            >
              Compare ({compareListings.length})
            </button>
          </div>
        </div>
      )}

      {/* Comparison Drawer Backdrop & Modal */}
      {isCompareOpen && (
        <div
          onClick={closeCompare}
          aria-hidden="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs"
        />
      )}

      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={isCompareOpen}
        aria-hidden={!isCompareOpen}
        aria-label="Compare marketplace goods"
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[85vh] transform overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl transition-all duration-300 focus:outline-none sm:p-8 ${
          isCompareOpen
            ? "visible translate-y-0"
            : "pointer-events-none invisible translate-y-full"
        }`}
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                Side-by-Side Comparison ({compareListings.length} of 3)
              </h2>
              <p className="text-xs text-slate-500">
                Specs, landed cost, category-median benchmarks, and spec winners aligned dynamically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearCompare}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:border-black hover:text-black"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={closeCompare}
                aria-label="Close comparison drawer"
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-black"
              >
                <IoMdClose className="h-6 w-6" />
              </button>
            </div>
          </div>

          {compareListings.length < 2 && (
            <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
              Add at least one more item using the Compare button on product cards to compare side by side.
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 align-top">
                  <th className="w-44 py-3 pr-4 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Attribute
                  </th>
                  {compareListings.map((listing, idx) => {
                    const thumb = getListingDisplayImages(listing)[0];
                    const { price } = getListingPriceRange(listing);
                    const flow = getFulfillmentMeta(listing.fulfillmentType);
                    const ranked = analysis.items[idx];
                    const medianToneClass =
                      ranked?.medianStats.tone === "value"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                        : ranked?.medianStats.tone === "premium"
                          ? "border-amber-200 bg-amber-50 text-amber-950"
                          : "border-slate-200 bg-white text-slate-700";

                    return (
                      <th key={listing._id} className="w-60 px-3 pb-4">
                        <div
                          className={`relative rounded-2xl border p-3 ${
                            ranked?.isOverallWinner
                              ? "border-emerald-300 bg-emerald-50/40 ring-1 ring-emerald-200"
                              : "border-gray-100 bg-slate-50"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => removeFromCompare(listing._id)}
                            aria-label={`Remove ${listing.name}`}
                            className="absolute right-2 top-2 rounded-full bg-white p-1 text-gray-500 shadow-xs hover:text-black"
                          >
                            <IoMdClose className="h-3.5 w-3.5" />
                          </button>

                          {compareListings.length >= 2 && ranked && (
                            <div className="mb-2 flex flex-wrap items-center gap-1.5 pr-6">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  ranked.isOverallWinner
                                    ? "bg-emerald-800 text-white"
                                    : "bg-slate-200 text-slate-800"
                                }`}
                              >
                                {ranked.isOverallWinner && (
                                  <HiOutlineTrophy className="h-3 w-3" aria-hidden="true" />
                                )}
                                #{ranked.rank}{" "}
                                {ranked.isOverallWinner ? "Best Value" : "Ranked"}
                              </span>
                              {ranked.specWinsCount > 0 && (
                                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-2xs">
                                  {ranked.specWinsCount}{" "}
                                  {ranked.specWinsCount === 1 ? "win" : "wins"}
                                </span>
                              )}
                            </div>
                          )}

                          <img
                            src={thumb?.url}
                            alt={thumb?.altText || listing.name}
                            className="h-28 w-full rounded-xl object-cover"
                          />
                          <span
                            className={`mt-2.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${flow.toneClass}`}
                          >
                            {flow.shortLabel}
                          </span>
                          <Link
                            to={`/product/${listing._id}`}
                            onClick={closeCompare}
                            className="mt-1.5 block text-sm font-bold text-slate-900 hover:underline"
                          >
                            {listing.name}
                          </Link>
                          <p className="mt-1 text-base font-black text-slate-900">
                            {formatPrice(price, listing.currency || "USD")}
                          </p>
                          {ranked && (
                            <span
                              className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${medianToneClass}`}
                            >
                              {ranked.medianStats.badgeLabel}
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-gray-500">
                    Est. Landed Cost
                  </td>
                  {analysis.items.map((item, idx) => {
                    const isLowest =
                      analysis.landedCostWinnerIndices.includes(idx);
                    return (
                      <td
                        key={`${item.listingId}-landed`}
                        className={`px-3 py-3 text-gray-800 ${
                          isLowest ? "bg-emerald-50/70" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                          <span>{formatPrice(item.landedCost.landedTotalUsd, "USD")}</span>
                          {isLowest && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-950">
                              Lowest
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] font-normal text-gray-500">
                          {item.landedCost.modeNote}
                        </p>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="py-3 pr-4 font-semibold text-gray-500">
                    Category Median
                  </td>
                  {analysis.items.map((item) => (
                    <td
                      key={`${item.listingId}-median`}
                      className="px-3 py-3 text-gray-700"
                    >
                      <p className="font-semibold text-slate-900">
                        {formatPrice(item.medianStats.medianPriceUsd, "USD")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        {item.medianStats.categoryLabel} ({item.medianStats.peerCount}{" "}
                        {item.medianStats.peerCount === 1 ? "peer" : "peers"})
                      </p>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3 pr-4 font-semibold text-gray-500">Rating</td>
                  {compareListings.map((listing, idx) => {
                    const isRatingWinner =
                      analysis.ratingWinnerIndices.includes(idx);
                    return (
                      <td
                        key={listing._id}
                        className={`px-3 py-3 text-gray-800 ${
                          isRatingWinner ? "bg-emerald-50/70" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <FaStar className="h-3.5 w-3.5 text-amber-400" />
                            {Number(listing.rating || 0).toFixed(1)}
                            <span className="font-normal text-gray-400">
                              ({listing.numReviews || 0})
                            </span>
                          </span>
                          {isRatingWinner && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-950">
                              Top Rated
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-gray-500">Seller</td>
                  {compareListings.map((listing) => (
                    <td key={listing._id} className="px-3 py-3 text-gray-800">
                      <div className="flex items-center gap-1 font-medium">
                        <span>{listing.seller?.storeName || listing.brand || "Verified Store"}</span>
                        {listing.seller?.verified && (
                          <HiOutlineCheckBadge
                            className="h-4 w-4 text-emerald-600"
                            title="Verified Seller"
                          />
                        )}
                      </div>
                      {listing.seller?.responseTime && (
                        <p className="text-[11px] text-gray-400">
                          {listing.seller.responseTime}
                        </p>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-gray-500">Location</td>
                  {compareListings.map((listing) => (
                    <td key={listing._id} className="px-3 py-3 text-gray-700">
                      <span className="inline-flex items-center gap-1">
                        <HiOutlineMapPin className="h-3.5 w-3.5 text-gray-400" />
                        {formatListingLocation(listing.location)}
                      </span>
                    </td>
                  ))}
                </tr>
                {analysis.specRows.map((row) => (
                  <tr
                    key={row.key}
                    className={row.hasDifference ? "bg-amber-50/40" : undefined}
                  >
                    <td className="py-3 pr-4 font-semibold text-gray-500">
                      {row.label}
                      {row.hasDifference && (
                        <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          Differs
                        </span>
                      )}
                    </td>
                    {row.cells.map((val, idx) => {
                      const isWinner = row.winnerIndices.includes(idx);
                      return (
                        <td
                          key={`${row.key}-${idx}`}
                          className={`px-3 py-3 font-medium text-gray-900 ${
                            isWinner ? "bg-emerald-50/80" : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{val}</span>
                            {isWinner && row.winnerLabel && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-950">
                                {row.winnerLabel}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
