import { useMemo, useState } from "react";
import { HiOutlineInbox } from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { getLocationOption } from "../../data/locations";
import { getCategoryById } from "../../data/taxonomy";
import {
  useBuyerRequestsQuery,
  useRequestMutations,
} from "../../hooks/queries/useRequestsQueries";
import { useMySellerProfileQuery } from "../../hooks/queries/useSellersQueries";
import { useDocumentMeta } from "../../hooks/useDocumentMeta";
import type { BuyerRequestWithQuotes } from "../../types/request";
import {
  summarizeQuotes,
  summarizeRequestAttributes,
  validateSellerQuote,
} from "../../utils/requestHelpers";

function QuoteForm({
  request,
  sellerId,
  sellerName,
  sellerSlug,
}: {
  request: BuyerRequestWithQuotes;
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
}) {
  const { submitQuoteMutation } = useRequestMutations();
  const [draft, setDraft] = useState({
    priceUsd: "",
    leadTimeDays: "3",
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const alreadyQuoted = request.quotes.some(
    (quote) => quote.sellerId === sellerId && quote.status !== "declined",
  );

  if (alreadyQuoted) {
    const mine = request.quotes.find(
      (quote) => quote.sellerId === sellerId && quote.status !== "declined",
    );
    return (
      <p className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
        You quoted ${mine?.priceUsd} with a {mine?.leadTimeDays}-day lead time.
        Status: <strong>{mine?.status}</strong>.
      </p>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const outcome = validateSellerQuote(draft);
    if (!outcome.isValid) {
      setErrors(outcome.errors);
      toast.error("Please correct your quote.");
      return;
    }

    try {
      await submitQuoteMutation.mutateAsync({
        requestId: request._id,
        sellerId,
        sellerName,
        sellerSlug,
        priceUsd: Number(draft.priceUsd),
        leadTimeDays: Number(draft.leadTimeDays),
        message: draft.message.trim(),
      });
      toast.success("Quote sent to the buyer.");
      setDraft({ priceUsd: "", leadTimeDays: "3", message: "" });
      setErrors({});
    } catch (err) {
      const apiErrors = (err as { fieldErrors?: Record<string, string> })
        ?.fieldErrors;
      if (apiErrors) setErrors(apiErrors);
      toast.error((err as Error)?.message || "Could not send the quote.");
    }
  };

  const cls = (key: string) =>
    `w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
      errors[key]
        ? "border-rabbit-red focus:border-rabbit-red"
        : "border-gray-300 focus:border-black"
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`price-${request._id}`}
            className="mb-1 block text-[11px] font-semibold text-gray-700"
          >
            Your quote (USD)
          </label>
          <input
            id={`price-${request._id}`}
            type="number"
            min={1}
            value={draft.priceUsd}
            onChange={(e) => setDraft((p) => ({ ...p, priceUsd: e.target.value }))}
            aria-invalid={Boolean(errors.priceUsd)}
            className={cls("priceUsd")}
          />
          {errors.priceUsd && (
            <p role="alert" className="mt-1 text-[11px] text-rabbit-red">
              {errors.priceUsd}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor={`lead-${request._id}`}
            className="mb-1 block text-[11px] font-semibold text-gray-700"
          >
            Lead time (days)
          </label>
          <input
            id={`lead-${request._id}`}
            type="number"
            min={1}
            max={90}
            value={draft.leadTimeDays}
            onChange={(e) =>
              setDraft((p) => ({ ...p, leadTimeDays: e.target.value }))
            }
            aria-invalid={Boolean(errors.leadTimeDays)}
            className={cls("leadTimeDays")}
          />
          {errors.leadTimeDays && (
            <p role="alert" className="mt-1 text-[11px] text-rabbit-red">
              {errors.leadTimeDays}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor={`msg-${request._id}`}
          className="mb-1 block text-[11px] font-semibold text-gray-700"
        >
          What the buyer gets
        </label>
        <textarea
          id={`msg-${request._id}`}
          rows={3}
          value={draft.message}
          onChange={(e) => setDraft((p) => ({ ...p, message: e.target.value }))}
          aria-invalid={Boolean(errors.message)}
          className={cls("message")}
          placeholder="Specification, condition, warranty, and delivery or collection terms."
        />
        {errors.message && (
          <p role="alert" className="mt-1 text-[11px] text-rabbit-red">
            {errors.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitQuoteMutation.isPending}
        className="rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
      >
        {submitQuoteMutation.isPending ? "Sending…" : "Send quote"}
      </button>
    </form>
  );
}

export default function BuyerLeadsPage() {
  useDocumentMeta({
    title: "Open Buyer Leads",
    description:
      "Browse buyer requests matching your categories and bid with a structured quote.",
    noIndex: true,
  });

  const { user, isAdmin } = useAuth();
  const { t, formatPrice } = useMarketplace();
  const mySellerQuery = useMySellerProfileQuery(user?._id);
  const { data, isLoading } = useBuyerRequestsQuery({ status: "open" });

  const seller = mySellerQuery.data;
  const sellerId = seller?._id || (isAdmin ? "seller-rabbit" : "");
  const sellerName = seller?.storeName || "Rabbit Flagship";

  const requests = useMemo(() => data?.items || [], [data]);

  if (!sellerId && !isLoading) {
    return (
      <div className="bg-[#f8f8f8] py-14">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h1 className="text-2xl font-black text-gray-900">
            Open Buyer Leads
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            You need a seller account to quote on buyer requests.
          </p>
          <Link
            to="/become-seller"
            className="mt-6 inline-block rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
          >
            Become a Seller
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-black text-white">
              <HiOutlineInbox className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-gray-900 sm:text-3xl">
                {t("requests.leadsTitle")}
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                {t("requests.leadsSubtitle")}
              </p>
            </div>
          </div>
          <Link
            to="/seller/dashboard"
            className="rounded-full border border-gray-300 px-5 py-2.5 text-xs font-semibold text-gray-800 transition hover:border-black"
          >
            Back to dashboard
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-3xl border border-gray-100 bg-white"
              />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-white py-14 text-center">
            <p className="text-base font-semibold text-gray-800">
              No open buyer requests right now
            </p>
            <p className="mt-2 text-sm text-gray-500">
              New requests appear here as soon as buyers post them.
            </p>
          </div>
        ) : (
          <ul className="space-y-5">
            {requests.map((request) => {
              const spread = summarizeQuotes(request.quotes);
              const specs = summarizeRequestAttributes(request, 4);
              const category = getCategoryById(request.categoryId);
              const location = getLocationOption(request.location);

              return (
                <li
                  key={request._id}
                  className="rounded-3xl bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500">
                        {category?.name} · {location.label}
                      </p>
                      <h2 className="mt-1 text-lg font-bold tracking-tight text-gray-900">
                        {request.title}
                      </h2>
                      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-gray-600">
                        {request.description}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs uppercase tracking-wider text-gray-500">
                        Buyer budget
                      </p>
                      <p className="text-sm font-bold text-gray-900">
                        {formatPrice(request.budgetMinUsd)} –{" "}
                        {formatPrice(request.budgetMaxUsd)}
                      </p>
                      <p className="mt-1 text-[11px] text-gray-500">
                        {spread.count} competing{" "}
                        {spread.count === 1 ? "quote" : "quotes"}
                        {spread.lowestUsd !== null
                          ? ` · lowest ${formatPrice(spread.lowestUsd)}`
                          : ""}
                      </p>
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
                    <QuoteForm
                      request={request}
                      sellerId={sellerId}
                      sellerName={sellerName}
                      sellerSlug={seller?.slug}
                    />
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
