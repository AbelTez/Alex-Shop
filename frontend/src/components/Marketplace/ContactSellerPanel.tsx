import { useState } from "react";
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckCircle,
  HiOutlineHandThumbUp,
  HiOutlinePhone,
} from "react-icons/hi2";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  useInteractionMutations,
  useListingOffersQuery,
} from "../../hooks/queries/useInteractionsQueries.ts";
import { useChatMutations } from "../../hooks/queries/useChatQueries.ts";
import type { ContactSellerListing } from "../../types/listing.ts";
import { convertCurrencyAmount } from "../../utils/currencyHelpers.ts";
import ListingChatDrawer from "../Chat/ListingChatDrawer.tsx";

/**
 * Interactive direct-deal panel for `contact_seller` listings:
 * phone reveal, structured negotiable offer submission, and seller messaging.
 */
export default function ContactSellerPanel({
  listing,
}: {
  listing: ContactSellerListing;
}) {
  const { user } = useAuth();
  const { currency, formatPrice } = useMarketplace();
  const { submitOfferMutation, revealPhoneMutation } = useInteractionMutations(
    listing._id,
  );
  const { openThreadMutation } = useChatMutations();
  const offersQuery = useListingOffersQuery(listing._id);
  const [drawerThreadId, setDrawerThreadId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"offer" | "message">("offer");
  const suggestedBase = Math.round(listing.price * 0.95);
  const [offerInput, setOfferInput] = useState(() =>
    String(
      convertCurrencyAmount(
        suggestedBase,
        currency,
        listing.currency || "USD",
      ),
    ),
  );
  const [messageInput, setMessageInput] = useState("");
  const [revealedPhone, setRevealedPhone] = useState<string>("");

  const handleRevealPhone = async () => {
    try {
      const res = await revealPhoneMutation.mutateAsync();
      setRevealedPhone(res.phone);
      toast.success(`Seller phone revealed: ${res.phone}`);
    } catch (err) {
      toast.error((err as Error).message || "Could not reveal phone number.");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const parsedAmount = Number(offerInput);
      const record = await submitOfferMutation.mutateAsync({
        buyerName: user?.name || "Marketplace Buyer",
        buyerEmail: user?.email || "buyer@example.com",
        amount: activeTab === "offer" ? parsedAmount : null,
        currency,
        message: messageInput,
        type: activeTab === "offer" ? "offer" : "inquiry",
      });
      setMessageInput("");
      toast.success(
        record.type === "offer"
          ? `Offer sent to ${listing.seller?.storeName || "seller"}!`
          : "Inquiry sent to seller!",
      );
    } catch (err) {
      toast.error((err as Error).message || "Could not send request.");
    }
  };

  const submittedRecords = offersQuery.data || [];

  const handleOpenLiveChat = async () => {
    try {
      const thread = await openThreadMutation.mutateAsync({
        listingId: listing._id,
        buyerName: user?.name || "Marketplace Buyer",
        buyerEmail: user?.email || "guest@example.com",
      });
      setDrawerThreadId(thread._id);
    } catch (err) {
      toast.error((err as Error).message || "Could not open chat drawer.");
    }
  };

  return (
    <>
    <div id="listing-primary-action" className="mt-7 space-y-4">
      {/* Top Deal Action Row: Phone Reveal + Open Live Chat + Tab Switch */}
      <div className="flex flex-wrap items-center gap-2.5">
        {revealedPhone ? (
          <a
            href={`tel:${revealedPhone.replace(/[^+\d]/g, "")}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-emerald-600 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-100"
          >
            <HiOutlinePhone className="h-4 w-4" />
            Call {revealedPhone}
          </a>
        ) : (
          <button
            type="button"
            disabled={revealPhoneMutation.isPending}
            onClick={handleRevealPhone}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-emerald-700 bg-emerald-700 px-4 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            <HiOutlinePhone className="h-4 w-4" />
            {revealPhoneMutation.isPending ? "Revealing..." : "Reveal Phone"}
          </button>
        )}

        <button
          type="button"
          disabled={openThreadMutation.isPending}
          onClick={() => void handleOpenLiveChat()}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-xs font-bold uppercase tracking-wide text-slate-900 transition hover:border-black"
        >
          <HiOutlineChatBubbleLeftRight className="h-4 w-4" />
          Open Chat
        </button>

        <div className="inline-flex rounded-2xl border border-gray-200 bg-gray-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("offer")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide transition ${
              activeTab === "offer"
                ? "bg-black text-white shadow-2xs"
                : "text-gray-600 hover:text-black"
            }`}
          >
            <HiOutlineHandThumbUp className="h-4 w-4" />
            Make Offer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("message")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide transition ${
              activeTab === "message"
                ? "bg-black text-white shadow-2xs"
                : "text-gray-600 hover:text-black"
            }`}
          >
            <HiOutlineChatBubbleLeftRight className="h-4 w-4" />
            Message
          </button>
        </div>
      </div>

      {/* Offer / Inquiry Composer */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-4"
      >
        {activeTab === "offer" ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="seller-offer-amount"
                className="font-bold uppercase tracking-wide text-gray-700"
              >
                Your Offer ({currency})
              </label>
              <span className="text-gray-500">
                Asking:{" "}
                <strong className="text-gray-900">
                  {formatPrice(listing.price, listing.currency || "USD")}
                </strong>
              </span>
            </div>
            <input
              id="seller-offer-amount"
              type="number"
              min="1"
              step="any"
              required
              value={offerInput}
              onChange={(event) => setOfferInput(event.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-bold text-gray-900 focus:border-black focus:outline-none"
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="seller-offer-note"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-700"
          >
            {activeTab === "offer" ? "Note to seller (optional)" : "Your Question"}
          </label>
          <textarea
            id="seller-offer-note"
            rows={2}
            required={activeTab === "message"}
            value={messageInput}
            onChange={(event) => setMessageInput(event.target.value)}
            placeholder={
              activeTab === "offer"
                ? "e.g., Available to inspect today in Kazanchis with cash or CBE transfer."
                : "Ask about condition, service history, or pickup availability..."
            }
            className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-black focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitOfferMutation.isPending}
          className="w-full rounded-xl bg-black py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
        >
          {submitOfferMutation.isPending
            ? "Sending..."
            : activeTab === "offer"
              ? "Send Offer to Seller"
              : "Send Inquiry"}
        </button>
      </form>

      {/* Persisted Offer / Inquiry Activity */}
      {submittedRecords.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
          <p className="font-bold uppercase tracking-wide text-emerald-800">
            Recent Direct Deal Activity ({submittedRecords.length})
          </p>
          {submittedRecords.slice(0, 3).map((rec) => (
            <div
              key={rec._id}
              className="flex items-start justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 shadow-2xs"
            >
              <div>
                <p className="flex items-center gap-1 font-semibold text-slate-900">
                  <HiOutlineCheckCircle className="h-4 w-4 text-emerald-600" />
                  {rec.type === "offer" && rec.amount
                    ? `Offer: ${rec.currency} ${rec.amount.toLocaleString()}`
                    : "Seller Inquiry"}
                </p>
                {rec.message && (
                  <p className="mt-0.5 text-slate-600">{rec.message}</p>
                )}
              </div>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                {rec.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>

    <ListingChatDrawer
      threadId={drawerThreadId}
      isOpen={Boolean(drawerThreadId)}
      onClose={() => setDrawerThreadId(null)}
    />
    </>
  );
}
