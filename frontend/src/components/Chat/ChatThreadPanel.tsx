import { useEffect, useMemo, useState } from "react";
import {
  HiOutlineBanknotes,
  HiOutlineCheck,
  HiOutlineCheckBadge,
  HiOutlineExclamationTriangle,
  HiOutlineHandThumbUp,
  HiOutlinePaperAirplane,
  HiOutlinePhoto,
  HiOutlineShieldCheck,
  HiOutlineTag,
  HiXMark,
} from "react-icons/hi2";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  detectOffPlatformScamRisk,
  SAMPLE_CHAT_ATTACHMENTS,
  SELLER_CANNED_REPLIES,
} from "../../data/chatSeeds.ts";
import {
  useChatMutations,
  useChatRealtimeSubscription,
} from "../../hooks/queries/useChatQueries.ts";
import type { ChatThread, OfferBubbleStatus } from "../../types/chat.ts";
import { convertCurrencyAmount, formatMoney } from "../../utils/currencyHelpers.ts";

export interface ChatThreadPanelProps {
  thread: ChatThread;
  initialRole?: "buyer" | "seller";
  onCloseDrawer?: () => void;
}

const OFFER_BADGE_CLASS: Record<OfferBubbleStatus, string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-200",
  accepted: "bg-emerald-100 text-emerald-900 border-emerald-300",
  countered: "bg-blue-100 text-blue-900 border-blue-200",
  declined: "bg-red-100 text-red-900 border-red-200",
  paid: "bg-slate-900 text-white border-slate-900",
};

/**
 * Stateful structured chat & negotiation thread supporting:
 * - Buyer & Seller inline offer acceptance / counter / decline state machine
 * - Promoted Pay Agreed Price CTA -> managed Escrow Checkout handoff
 * - Cross-tab BroadcastChannel typing indicators & read receipts
 * - Scam-warning interstitial when off-platform prepayment wording appears
 * - Image attachments, shared listing cards, and seller canned replies
 */
export default function ChatThreadPanel({
  thread,
  initialRole = "buyer",
  onCloseDrawer,
}: ChatThreadPanelProps) {
  const { user } = useAuth();
  const { currency, formatPrice } = useMarketplace();
  const { sendMessageMutation, respondOfferMutation, markReadMutation } =
    useChatMutations();
  const { remoteTyping, broadcastTyping } = useChatRealtimeSubscription(
    thread._id,
  );

  const [activeRole, setActiveRole] = useState<"buyer" | "seller">(initialRole);
  const [messageText, setMessageText] = useState("");
  const [offerDraftOpen, setOfferDraftOpen] = useState(false);
  const [offerAmountInput, setOfferAmountInput] = useState(() =>
    String(Math.round(thread.listingPrice * 0.92)),
  );
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>(
    {},
  );
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [selectedAttachmentUrl, setSelectedAttachmentUrl] = useState("");
  const [scamConfirmed, setScamConfirmed] = useState(false);

  const unreadForActive =
    activeRole === "buyer" ? thread.unreadByBuyer : thread.unreadBySeller;

  useEffect(() => {
    if (unreadForActive > 0) {
      markReadMutation.mutate({ threadId: thread._id, readerRole: activeRole });
    }
  }, [thread._id, activeRole, unreadForActive, markReadMutation]);

  const scamRisk = useMemo(
    () => detectOffPlatformScamRisk(messageText),
    [messageText],
  );

  const actorDisplayName =
    activeRole === "seller"
      ? thread.sellerName
      : user?.name || thread.buyerName;

  const handleTypingChange = (nextText: string) => {
    setMessageText(nextText);
    setScamConfirmed(false);
    broadcastTyping(
      thread._id,
      activeRole,
      actorDisplayName,
      nextText.trim().length > 0,
    );
  };

  const handleSendTextOrMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scamRisk.isRisky && !scamConfirmed) {
      toast.error(
        "Review the scam protection warning or confirm before sending.",
      );
      return;
    }

    try {
      await sendMessageMutation.mutateAsync({
        threadId: thread._id,
        senderRole: activeRole,
        senderName: actorDisplayName,
        senderEmail: user?.email,
        kind: selectedAttachmentUrl && !messageText.trim() ? "image" : "text",
        text: messageText.trim(),
        attachments: selectedAttachmentUrl
          ? [{ url: selectedAttachmentUrl, kind: "image", caption: "Inspection photo" }]
          : undefined,
      });
      setMessageText("");
      setSelectedAttachmentUrl("");
      setAttachmentMenuOpen(false);
      setScamConfirmed(false);
      broadcastTyping(thread._id, activeRole, actorDisplayName, false);
    } catch (err) {
      toast.error((err as Error).message || "Could not send message.");
    }
  };

  const handleSendOfferBubble = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(offerAmountInput);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      toast.error("Enter a positive offer amount in USD.");
      return;
    }
    try {
      await sendMessageMutation.mutateAsync({
        threadId: thread._id,
        senderRole: activeRole,
        senderName: actorDisplayName,
        senderEmail: user?.email,
        kind: "offer",
        text: `Proposed offer of ${formatMoney(numericVal, "USD")} (${formatMoney(
          convertCurrencyAmount(numericVal, "ETB", "USD"),
          "ETB",
        )})`,
        offerAmountUsd: numericVal,
        displayCurrency: currency,
      });
      setOfferDraftOpen(false);
      toast.success("Offer sent inside thread.");
    } catch (err) {
      toast.error((err as Error).message || "Could not send offer.");
    }
  };

  const handleShareListingCard = async () => {
    try {
      await sendMessageMutation.mutateAsync({
        threadId: thread._id,
        senderRole: activeRole,
        senderName: actorDisplayName,
        kind: "listing_card",
        text: `Shared listing details for ${thread.listingName}`,
        sharedListingId: thread.listingId,
      });
      toast.success("Shared listing card in conversation.");
    } catch (err) {
      toast.error((err as Error).message || "Could not share listing card.");
    }
  };

  const handleOfferDecision = async (
    offerId: string,
    action: "accept" | "counter" | "decline",
    fallbackUsd: number,
  ) => {
    try {
      const counterAmountUsd =
        action === "counter"
          ? Number(counterDrafts[offerId] || Math.round(fallbackUsd * 1.04))
          : undefined;
      await respondOfferMutation.mutateAsync({
        threadId: thread._id,
        offerId,
        action,
        actorRole: activeRole,
        actorName: actorDisplayName,
        counterAmountUsd,
        displayCurrency: currency,
      });
      if (action === "accept") {
        toast.success(
          "Offer accepted! Buyer can now click Pay Agreed Price for Escrow Checkout.",
        );
      } else if (action === "counter") {
        toast.info("Counter offer sent.");
      } else {
        toast.info("Offer declined.");
      }
    } catch (err) {
      toast.error((err as Error).message || "Could not update offer.");
    }
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header: Counterparty Info + Role Perspective Switch */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-bold text-slate-900">
              {activeRole === "buyer" ? thread.sellerName : thread.buyerName}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              <HiOutlineCheckBadge className="h-3.5 w-3.5" />
              Verified
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            Re:{" "}
            <Link
              to={`/product/${thread.listingId}`}
              className="font-semibold text-slate-800 underline-offset-2 hover:underline"
            >
              {thread.listingName}
            </Link>{" "}
            · Asking {formatPrice(thread.listingPrice, thread.listingCurrency)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Conversation role view"
            className="inline-flex rounded-xl border border-gray-200 bg-slate-100 p-0.5 text-[11px]"
          >
            {(["buyer", "seller"] as const).map((roleOption) => (
              <button
                key={roleOption}
                type="button"
                aria-pressed={activeRole === roleOption}
                onClick={() => setActiveRole(roleOption)}
                className={`rounded-lg px-2.5 py-1 font-bold transition ${
                  activeRole === roleOption
                    ? "bg-black text-white"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                {roleOption === "buyer" ? "Buyer View" : "Seller View"}
              </button>
            ))}
          </div>

          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close chat drawer"
              className="rounded-full border border-gray-200 p-1.5 text-slate-600 hover:border-black hover:text-black"
            >
              <HiXMark className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Deal Agreed Escrow Handoff Bar */}
      {thread.status === "deal_agreed" &&
        thread.agreedOfferId &&
        thread.agreedPriceUsd && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-950">
              <HiOutlineShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="font-bold">
                  Offer Agreed at {formatPrice(thread.agreedPriceUsd)} (
                  {formatMoney(
                    convertCurrencyAmount(thread.agreedPriceUsd, "ETB", "USD"),
                    "ETB",
                  )}
                  )
                </p>
                <p className="text-[11px] opacity-85">
                  Funds are held safely in Rabbit Escrow until inspection &
                  handoff.
                </p>
              </div>
            </div>

            <Link
              to={`/checkout?threadId=${encodeURIComponent(
                thread._id,
              )}&offerId=${encodeURIComponent(thread.agreedOfferId)}`}
              onClick={() => onCloseDrawer?.()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-xs transition hover:bg-emerald-800"
            >
              <HiOutlineBanknotes className="h-4 w-4" />
              Pay Agreed Price
            </Link>
          </div>
        )}

      {thread.status === "paid" && thread.linkedOrderId && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-2.5 text-xs text-white">
          <span>
            Escrow Checkout Complete · Order{" "}
            <strong className="font-mono">#{thread.linkedOrderId}</strong>
          </span>
          <Link
            to={`/order/${thread.linkedOrderId}`}
            onClick={() => onCloseDrawer?.()}
            className="rounded-lg bg-white px-3 py-1 font-bold text-slate-900 hover:bg-gray-100"
          >
            View Escrow Timeline →
          </Link>
        </div>
      )}

      {/* Message Stream */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-5">
        {thread.messages.map((msg) => {
          if (msg.senderRole === "system" || msg.kind === "system_notice") {
            return (
              <div key={msg._id} className="flex justify-center">
                <div className="max-w-md rounded-full border border-slate-200 bg-white px-4 py-1.5 text-center text-[11px] font-medium text-slate-600 shadow-2xs">
                  {msg.text}
                </div>
              </div>
            );
          }

          const isOwn = msg.senderRole === activeRole;
          const isReadByPeer =
            msg.senderRole === "buyer" ? msg.readBySeller : msg.readByBuyer;

          return (
            <div
              key={msg._id}
              className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
            >
              <span className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {msg.senderName} ·{" "}
                {new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>

              {/* Shared Listing Card */}
              {msg.kind === "listing_card" && msg.sharedListing && (
                <Link
                  to={`/product/${msg.sharedListing.listingId}`}
                  className="mb-1.5 flex w-72 items-center gap-3 rounded-2xl border border-gray-200 bg-white p-2.5 text-left shadow-2xs hover:border-black"
                >
                  <img
                    src={msg.sharedListing.image}
                    alt={msg.sharedListing.name}
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {msg.sharedListing.name}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-emerald-700">
                      {formatPrice(
                        msg.sharedListing.price,
                        msg.sharedListing.currency,
                      )}
                    </p>
                    <p className="text-[10px] uppercase text-slate-400">
                      {msg.sharedListing.category}
                    </p>
                  </div>
                </Link>
              )}

              {/* Structured Offer State Machine Bubble */}
              {msg.kind === "offer" && msg.offer ? (
                <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <HiOutlineHandThumbUp className="h-3.5 w-3.5 text-amber-600" />
                      Structured Offer
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        OFFER_BADGE_CLASS[msg.offer.status]
                      }`}
                    >
                      {msg.offer.status}
                    </span>
                  </div>

                  <p className="mt-2 text-2xl font-black text-slate-900">
                    {formatMoney(msg.offer.amountUsd, "USD")}
                  </p>
                  <p className="text-xs font-semibold text-slate-500">
                    ≈{" "}
                    {formatMoney(
                      convertCurrencyAmount(msg.offer.amountUsd, "ETB", "USD"),
                      "ETB",
                    )}
                  </p>

                  {msg.text && (
                    <p className="mt-2 text-xs text-slate-600">{msg.text}</p>
                  )}

                  {/* Counterparty inline response controls */}
                  {msg.offer.status === "pending" &&
                    msg.offer.proposedBy !== activeRole && (
                      <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={respondOfferMutation.isPending}
                            onClick={() =>
                              void handleOfferDecision(
                                msg.offer!.offerId,
                                "accept",
                                msg.offer!.amountUsd,
                              )
                            }
                            className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            Accept Offer
                          </button>
                          <button
                            type="button"
                            disabled={respondOfferMutation.isPending}
                            onClick={() =>
                              void handleOfferDecision(
                                msg.offer!.offerId,
                                "decline",
                                msg.offer!.amountUsd,
                              )
                            }
                            className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                          >
                            Decline
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="any"
                            aria-label={`Counter offer USD for ${msg.offer.offerId}`}
                            placeholder={String(
                              Math.round(msg.offer.amountUsd * 1.04),
                            )}
                            value={counterDrafts[msg.offer.offerId] || ""}
                            onChange={(e) =>
                              setCounterDrafts((prev) => ({
                                ...prev,
                                [msg.offer!.offerId]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            disabled={respondOfferMutation.isPending}
                            onClick={() =>
                              void handleOfferDecision(
                                msg.offer!.offerId,
                                "counter",
                                msg.offer!.amountUsd,
                              )
                            }
                            className="rounded-xl border border-gray-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-black"
                          >
                            Counter
                          </button>
                        </div>
                      </div>
                    )}

                  {/* Accepted state -> Managed Escrow Checkout handoff */}
                  {msg.offer.status === "accepted" && (
                    <div className="mt-3 border-t border-emerald-100 pt-3">
                      <Link
                        to={`/checkout?threadId=${encodeURIComponent(
                          thread._id,
                        )}&offerId=${encodeURIComponent(msg.offer.offerId)}`}
                        onClick={() => onCloseDrawer?.()}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-emerald-800"
                      >
                        <HiOutlineBanknotes className="h-4 w-4" />
                        Pay Agreed Price (Escrow)
                      </Link>
                    </div>
                  )}

                  {msg.offer.status === "paid" && msg.offer.orderId && (
                    <div className="mt-3 border-t border-gray-100 pt-2">
                      <Link
                        to={`/order/${msg.offer.orderId}`}
                        onClick={() => onCloseDrawer?.()}
                        className="text-xs font-bold text-blue-700 underline"
                      >
                        Escrow Order #{msg.offer.orderId} →
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                (msg.text || msg.attachments?.length) && (
                  <div
                    className={`max-w-md rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      isOwn
                        ? "bg-black text-white"
                        : "border border-gray-200 bg-white text-slate-800"
                    }`}
                  >
                    {msg.attachments?.map((att, idx) => (
                      <img
                        key={`${msg._id}-att-${idx}`}
                        src={att.url}
                        alt={att.caption || "Attachment"}
                        className="mb-2 max-h-44 w-full rounded-xl object-cover"
                      />
                    ))}
                    {msg.text && <p>{msg.text}</p>}
                    {msg.scamFlagged && (
                      <p className="mt-1.5 rounded bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-950">
                        Escrow Safety Reminder: Keep payments on Rabbit to stay protected.
                      </p>
                    )}
                  </div>
                )
              )}

              {isOwn && (
                <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                  <HiOutlineCheck className="h-3 w-3" />
                  {isReadByPeer ? "Read ✓✓" : "Sent"}
                </span>
              )}
            </div>
          );
        })}

        {remoteTyping && (
          <p
            aria-live="polite"
            className="text-xs font-semibold italic text-slate-500"
          >
            {remoteTyping.name} is typing…
          </p>
        )}
      </div>

      {/* Footer Composer Controls */}
      <div className="border-t border-gray-200 bg-white p-4">
        {/* Seller Canned Replies */}
        {activeRole === "seller" && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {SELLER_CANNED_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => handleTypingChange(reply)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-black hover:text-black"
              >
                {reply.length > 44 ? `${reply.slice(0, 44)}…` : reply}
              </button>
            ))}
          </div>
        )}

        {/* Scam Warning Interstitial */}
        {scamRisk.isRisky && (
          <div
            role="alert"
            className="mb-3 rounded-2xl border border-red-300 bg-red-50 p-3 text-xs text-red-900"
          >
            <div className="flex items-start gap-2">
              <HiOutlineExclamationTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-bold">
                  Off-Platform Payment Warning ({scamRisk.matchedTriggers.join(", ")})
                </p>
                <p className="mt-0.5 leading-relaxed">{scamRisk.guidance}</p>
                <label className="mt-2 inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={scamConfirmed}
                    onChange={(e) => setScamConfirmed(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-red-400"
                  />
                  I understand off-platform transfers are unprotected
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Inline Offer Builder */}
        {offerDraftOpen && (
          <form
            onSubmit={(e) => void handleSendOfferBubble(e)}
            className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs"
          >
            <label
              htmlFor="chat-offer-usd"
              className="font-bold text-amber-950"
            >
              Offer (USD):
            </label>
            <input
              id="chat-offer-usd"
              type="number"
              min="1"
              step="any"
              value={offerAmountInput}
              onChange={(e) => setOfferAmountInput(e.target.value)}
              className="w-32 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold"
            />
            <span className="text-amber-900">
              (≈{" "}
              {formatMoney(
                convertCurrencyAmount(Number(offerAmountInput) || 0, "ETB", "USD"),
                "ETB",
              )}
              )
            </span>
            <button
              type="submit"
              disabled={sendMessageMutation.isPending}
              className="ml-auto rounded-xl bg-black px-3.5 py-1.5 font-bold text-white hover:bg-gray-800"
            >
              Send Offer Bubble
            </button>
          </form>
        )}

        {/* Collapsible Attachment Picker */}
        {attachmentMenuOpen && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <span className="font-bold text-slate-700">Attach photo:</span>
            {SAMPLE_CHAT_ATTACHMENTS.map((sample) => (
              <button
                key={sample.url}
                type="button"
                onClick={() => setSelectedAttachmentUrl(sample.url)}
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  selectedAttachmentUrl === sample.url
                    ? "border-black bg-black text-white"
                    : "border-gray-300 bg-white text-slate-700"
                }`}
              >
                {sample.label}
              </button>
            ))}
            {selectedAttachmentUrl && (
              <button
                type="button"
                onClick={() => setSelectedAttachmentUrl("")}
                className="ml-auto font-semibold text-red-600 underline"
              >
                Clear photo
              </button>
            )}
          </div>
        )}

        {/* Message Form */}
        <form
          onSubmit={(e) => void handleSendTextOrMedia(e)}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setOfferDraftOpen((v) => !v)}
            aria-label="Toggle offer builder"
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
              offerDraftOpen
                ? "border-amber-500 bg-amber-50 text-amber-950"
                : "border-gray-200 text-slate-700 hover:border-black"
            }`}
          >
            <HiOutlineBanknotes className="h-4 w-4" />
            Offer
          </button>

          <button
            type="button"
            onClick={() => setAttachmentMenuOpen((v) => !v)}
            aria-label="Attach photo"
            className="inline-flex items-center gap-1 rounded-xl border border-gray-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-black"
          >
            <HiOutlinePhoto className="h-4 w-4" />
            Photo
          </button>

          <button
            type="button"
            onClick={() => void handleShareListingCard()}
            aria-label="Share listing card"
            className="inline-flex items-center gap-1 rounded-xl border border-gray-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-black"
          >
            <HiOutlineTag className="h-4 w-4" />
            Share Card
          </button>

          <input
            type="text"
            aria-label="Chat message input"
            placeholder="Write a message or propose delivery details..."
            value={messageText}
            onChange={(e) => handleTypingChange(e.target.value)}
            className="min-w-48 flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-xs focus:border-black focus:outline-none"
          />

          <button
            type="submit"
            disabled={
              sendMessageMutation.isPending ||
              (!messageText.trim() && !selectedAttachmentUrl)
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-40"
          >
            <HiOutlinePaperAirplane className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
