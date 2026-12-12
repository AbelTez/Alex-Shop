import { useMemo } from "react";
import { HiOutlineMegaphone } from "react-icons/hi2";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/authContext";
import { useMarketplace } from "../context/marketplaceContext";
import { getLocationOption } from "../data/locations";
import { getCategoryById } from "../data/taxonomy";
import {
  useBuyerRequestsQuery,
  useRequestMutations,
} from "../hooks/queries/useRequestsQueries";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import type { BuyerRequestWithQuotes, SellerQuote } from "../types/request";
import {
  describeQuoteVsBudget,
  summarizeQuotes,
  summarizeRequestAttributes,
} from "../utils/requestHelpers";

const STATUS_TONE: Record<string, string> = {
  open: "border-emerald-200 bg-emerald-50 text-emerald-900",
  awarded: "border-blue-200 bg-blue-50 text-blue-900",
  closed: "border-gray-200 bg-gray-50 text-gray-700",
  expired: "border-amber-200 bg-amber-50 text-amber-900",
};

function QuoteRow({
  quote,
  request,
  isLowest,
  onAccept,
  onPay,
  isBusy,
}: {
  quote: SellerQuote;
  request: BuyerRequestWithQuotes;
  isLowest: boolean;
  onAccept: (quoteId: string) => void;
  onPay: (quote: SellerQuote) => void;
  isBusy: boolean;
}) {
  const { formatPrice } = useMarketplace();
  const budget = describeQuoteVsBudget(quote, request);

  return (
    <li className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/store/${quote.sellerSlug || ""}`}
              className="text-sm font-bold text-gray-900 hover:text-rabbit-red"
            >
              {quote.sellerName}
            </Link>
            {isLowest && quote.status !== "declined" && (
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                Lowest quote
              </span>
            )}
            {quote.status === "accepted" && (
              <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-900">
                Accepted
              </span>
            )}
            {quote.status === "paid" && (
              <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                Paid into escrow
              </span>
            )}
            {quote.status === "declined" && (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                Declined
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
            {quote.message}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Ready in {quote.leadTimeDays}{" "}
            {quote.leadTimeDays === 1 ? "day" : "days"} ·{" "}
            <span
              className={
                budget.withinBudget ? "text-emerald-800" : "text-rabbit-red"
              }
            >
              {budget.label}
            </span>
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-lg font-black tracking-tight text-gray-900">
            {formatPrice(quote.priceUsd)}
          </p>
          {quote.status === "pending" && request.status === "open" && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onAccept(quote._id)}
              className="mt-2 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
            >
              Accept quote
            </button>
          )}
          {quote.status === "accepted" && (
            <button
              type="button"
              onClick={() => onPay(quote)}
              className="mt-2 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Pay agreed price
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function MyRequestsPage() {
  useDocumentMeta({
    title: "My Requests",
    description:
      "Track the requests you have posted and compare seller quotes on Rabbit Marketplace.",
    noIndex: true,
  });

  const { user } = useAuth();
  const { t, formatPrice } = useMarketplace();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight") || "";

  const buyerEmail = user?.email || "guest@example.com";
  const { data, isLoading } = useBuyerRequestsQuery({ buyerEmail });
  const { acceptQuoteMutation, closeRequestMutation } = useRequestMutations();

  const requests = useMemo(() => data?.items || [], [data]);

  const handleAccept = async (quoteId: string) => {
    try {
      await acceptQuoteMutation.mutateAsync(quoteId);
      toast.success("Quote accepted. You can now pay it into escrow.");
    } catch (err) {
      toast.error((err as Error)?.message || "Could not accept that quote.");
    }
  };

  const handlePay = (requestId: string, quote: SellerQuote) => {
    navigate(`/checkout?requestId=${requestId}&quoteId=${quote._id}`);
  };

  const handleClose = async (requestId: string) => {
    try {
      await closeRequestMutation.mutateAsync(requestId);
      toast.success("Request closed. Open bids were declined.");
    } catch (err) {
      toast.error((err as Error)?.message || "Could not close the request.");
    }
  };

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-gray-900 sm:text-3xl">
              {t("requests.myTitle")}
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {t("requests.mySubtitle")}
            </p>
          </div>
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-gray-800"
          >
            <HiOutlineMegaphone className="h-4 w-4" aria-hidden="true" />
            {t("requests.postCta")}
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-3xl border border-gray-100 bg-white"
              />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-white py-14 text-center">
            <p className="text-base font-semibold text-gray-800">
              You haven&apos;t posted a request yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Describe what you need and let sellers compete for it instead of
              searching listing by listing.
            </p>
            <Link
              to="/requests/new"
              className="mt-6 inline-block rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
            >
              {t("requests.postCta")}
            </Link>
          </div>
        ) : (
          <ul className="space-y-5">
            {requests.map((request) => {
              const spread = summarizeQuotes(request.quotes);
              const specs = summarizeRequestAttributes(request);
              const category = getCategoryById(request.categoryId);
              const location = getLocationOption(request.location);
              const isHighlighted = request._id === highlightId;

              return (
                <li
                  key={request._id}
                  className={`rounded-3xl bg-white p-5 shadow-sm sm:p-6 ${
                    isHighlighted ? "ring-2 ring-black" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            STATUS_TONE[request.status] || STATUS_TONE.closed
                          }`}
                        >
                          {request.status}
                        </span>
                        <span className="text-xs text-gray-500">
                          {category?.name} · {location.label}
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg font-bold tracking-tight text-gray-900">
                        {request.title}
                      </h2>
                      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-gray-600">
                        {request.description}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs uppercase tracking-wider text-gray-500">
                        Budget
                      </p>
                      <p className="text-sm font-bold text-gray-900">
                        {formatPrice(request.budgetMinUsd)} –{" "}
                        {formatPrice(request.budgetMaxUsd)}
                      </p>
                      {request.status === "open" && (
                        <button
                          type="button"
                          onClick={() => handleClose(request._id)}
                          className="mt-2 rounded-full border border-gray-300 px-3.5 py-1.5 text-[11px] font-semibold text-gray-700 transition hover:border-black"
                        >
                          Close request
                        </button>
                      )}
                    </div>
                  </div>

                  {specs.length > 0 && (
                    <dl className="mt-4 flex flex-wrap gap-2">
                      {specs.map((spec) => (
                        <div
                          key={spec.label}
                          className="rounded-lg border border-gray-100 bg-gray-50 px-2.5 py-1 text-[11px]"
                        >
                          <dt className="inline font-semibold text-gray-700">
                            {spec.label}:{" "}
                          </dt>
                          <dd className="inline text-gray-600">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div className="mt-5 border-t border-gray-100 pt-4">
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                      <span className="font-bold text-gray-900">
                        {spread.count}{" "}
                        {spread.count === 1 ? "quote" : "quotes"}
                      </span>
                      {spread.lowestUsd !== null && (
                        <span>Lowest {formatPrice(spread.lowestUsd)}</span>
                      )}
                      {spread.medianUsd !== null && (
                        <span>Median {formatPrice(spread.medianUsd)}</span>
                      )}
                      {spread.highestUsd !== null && (
                        <span>Highest {formatPrice(spread.highestUsd)}</span>
                      )}
                    </div>

                    {request.quotes.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-500">
                        No quotes yet. Sellers in this category will see your
                        request in their leads feed.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {request.quotes.map((quote) => (
                          <QuoteRow
                            key={quote._id}
                            quote={quote}
                            request={request}
                            isLowest={
                              spread.lowestUsd !== null &&
                              quote.priceUsd === spread.lowestUsd
                            }
                            onAccept={handleAccept}
                            onPay={(q) => handlePay(request._id, q)}
                            isBusy={acceptQuoteMutation.isPending}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
