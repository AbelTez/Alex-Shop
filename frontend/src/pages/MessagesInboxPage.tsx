import { useMemo, useState } from "react";
import { HiOutlineChatBubbleLeftRight } from "react-icons/hi2";
import { Link, useNavigate, useParams } from "react-router-dom";
import ChatThreadPanel from "../components/Chat/ChatThreadPanel.tsx";
import { useMarketplace } from "../context/marketplaceContext.ts";
import { useChatThreadsQuery } from "../hooks/queries/useChatQueries.ts";
import { useDocumentMeta } from "../hooks/useDocumentMeta.js";

type InboxFilter = "all" | "deal_agreed" | "open" | "paid";

/**
 * Full marketplace Messages & Offer Inbox (/messages and /messages/:threadId).
 * Syncs across tabs live via BroadcastChannel + TanStack Query.
 */
export default function MessagesInboxPage() {
  useDocumentMeta({
    title: "Messages & Offers Inbox",
    description:
      "Negotiate structured offers, inspect shared listing photos, and jump straight into Escrow Checkout.",
    noIndex: true,
  });

  const { threadId } = useParams();
  const navigate = useNavigate();
  const { formatPrice } = useMarketplace();
  const threadsQuery = useChatThreadsQuery();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [search, setSearch] = useState("");

  const allThreads = useMemo(
    () => threadsQuery.data || [],
    [threadsQuery.data],
  );

  const visibleThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allThreads.filter((t) => {
      if (filter !== "all" && t.status !== filter) return false;
      if (q) {
        const hay =
          `${t.listingName} ${t.sellerName} ${t.buyerName} ${t.lastMessagePreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allThreads, filter, search]);

  const activeThread = useMemo(
    () =>
      allThreads.find((t) => t._id === threadId) ||
      visibleThreads[0] ||
      allThreads[0] ||
      null,
    [allThreads, visibleThreads, threadId],
  );

  if (threadsQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-[520px] animate-pulse rounded-3xl bg-gray-100" />
      </div>
    );
  }

  return (
    <div className="bg-[#f8f8f8] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
              Direct Messaging & Offers
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-900">
              Marketplace Inbox
            </h1>
          </div>

          <Link
            to="/collections/all"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-800 hover:border-black"
          >
            Browse Listings
          </Link>
        </div>

        <div className="grid min-h-[620px] overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm lg:grid-cols-12">
          {/* Left Thread Sidebar */}
          <aside className="flex flex-col border-b border-gray-200 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="space-y-3 border-b border-gray-100 p-4">
              <input
                type="search"
                aria-label="Search conversations"
                placeholder="Search item, seller, or buyer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "deal_agreed", label: "Ready to Pay" },
                    { id: "open", label: "Open" },
                    { id: "paid", label: "Paid" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      filter === item.id
                        ? "bg-black text-white"
                        : "bg-slate-100 text-slate-600 hover:text-black"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
              {visibleThreads.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No conversations match this filter.
                </div>
              ) : (
                visibleThreads.map((t) => {
                  const isSelected = activeThread?._id === t._id;
                  const unread = t.unreadByBuyer + t.unreadBySeller;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => navigate(`/messages/${t._id}`)}
                      className={`flex w-full items-start gap-3 p-4 text-left transition ${
                        isSelected
                          ? "bg-slate-900 text-white"
                          : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      <img
                        src={t.listingImage}
                        alt={t.listingName}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-bold">
                            {t.sellerName}
                          </p>
                          {unread > 0 && (
                            <span className="rounded-full bg-rabbit-red px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </div>
                        <p
                          className={`truncate text-[11px] font-semibold ${
                            isSelected ? "text-gray-200" : "text-slate-800"
                          }`}
                        >
                          {t.listingName} · {formatPrice(t.listingPrice, t.listingCurrency)}
                        </p>
                        <p
                          className={`mt-1 truncate text-[11px] ${
                            isSelected ? "text-gray-300" : "text-slate-500"
                          }`}
                        >
                          {t.lastMessagePreview}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Conversation Canvas */}
          <div className="flex flex-col lg:col-span-8">
            {activeThread ? (
              <ChatThreadPanel key={activeThread._id} thread={activeThread} />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                <HiOutlineChatBubbleLeftRight className="h-12 w-12 text-slate-300" />
                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  Start negotiating cleanly
                </h2>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Open any vehicle or product listing to send structured offers,
                  share photos, and check out via Rabbit Escrow.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
