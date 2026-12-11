import { Link } from "react-router-dom";
import { useChatThreadByIdQuery } from "../../hooks/queries/useChatQueries.ts";
import { useModalBehavior } from "../../hooks/useModalBehavior.ts";
import ChatThreadPanel from "./ChatThreadPanel.tsx";

export interface ListingChatDrawerProps {
  threadId: string | null;
  isOpen: boolean;
  initialRole?: "buyer" | "seller";
  onClose: () => void;
}

/**
 * Slide-over chat & offer negotiation drawer opened directly from any listing
 * detail page or seller offer row.
 */
export default function ListingChatDrawer({
  threadId,
  isOpen,
  initialRole = "buyer",
  onClose,
}: ListingChatDrawerProps) {
  const drawerRef = useModalBehavior<HTMLDivElement>({
    isOpen,
    onClose,
  });

  const threadQuery = useChatThreadByIdQuery(isOpen ? threadId || undefined : undefined);

  if (!isOpen || !threadId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Listing negotiation thread"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl focus:outline-none"
      >
        {threadQuery.isPending ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
            Loading conversation...
          </div>
        ) : threadQuery.data ? (
          <>
            <div className="flex items-center justify-between border-b border-gray-100 bg-slate-50 px-4 py-2 text-[11px]">
              <span className="font-semibold text-slate-600">
                Real-time BroadcastChannel sync active
              </span>
              <Link
                to={`/messages/${threadQuery.data._id}`}
                onClick={onClose}
                className="font-bold text-blue-700 hover:underline"
              >
                Open Full Inbox →
              </Link>
            </div>
            <div className="min-h-0 flex-1">
              <ChatThreadPanel
                key={`${threadQuery.data._id}-${initialRole}`}
                thread={threadQuery.data}
                initialRole={initialRole}
                onCloseDrawer={onClose}
              />
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">
            Conversation not found.
          </div>
        )}
      </div>
    </div>
  );
}
