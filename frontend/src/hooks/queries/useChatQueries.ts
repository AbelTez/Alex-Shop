import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as chatApi from "../../api/chatApi.ts";
import { queryKeys } from "../../lib/queryClient.ts";
import type { CurrencyCode } from "../../types/listing.ts";
import type {
  ChatAttachment,
  ChatMessageKind,
  ChatParticipantRole,
} from "../../types/chat.ts";
import {
  CURRENT_TAB_ID,
  publishChatEvent,
  subscribeChatEvents,
} from "../../utils/chatTransport.ts";

/**
 * Subscribes React Query chat caches to cross-tab BroadcastChannel updates
 * and exposes remote typing indicators per thread.
 */
export function useChatRealtimeSubscription(activeThreadId?: string) {
  const queryClient = useQueryClient();
  const [rawTyping, setRawTyping] = useState<{
    threadId: string;
    role: "buyer" | "seller";
    name: string;
  } | null>(null);

  useEffect(() => {
    let typingTimeout: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = subscribeChatEvents((event) => {
      if (
        event.type === "thread_updated" ||
        event.type === "read_receipt"
      ) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
        return;
      }

      if (
        event.type === "typing" &&
        activeThreadId &&
        event.threadId === activeThreadId &&
        event.senderTabId !== CURRENT_TAB_ID
      ) {
        if (event.isTyping) {
          setRawTyping({
            threadId: event.threadId,
            role: event.senderRole,
            name: event.senderName,
          });
          if (typingTimeout) clearTimeout(typingTimeout);
          typingTimeout = setTimeout(() => {
            setRawTyping(null);
          }, 2600);
        } else {
          setRawTyping(null);
        }
      }
    });

    return () => {
      if (typingTimeout) clearTimeout(typingTimeout);
      unsubscribe();
    };
  }, [activeThreadId, queryClient]);

  const remoteTyping =
    rawTyping && activeThreadId && rawTyping.threadId === activeThreadId
      ? { role: rawTyping.role, name: rawTyping.name }
      : null;

  const broadcastTyping = (
    threadId: string,
    senderRole: "buyer" | "seller",
    senderName: string,
    isTyping: boolean,
  ) => {
    publishChatEvent({
      type: "typing",
      threadId,
      senderRole,
      senderName,
      isTyping,
      senderTabId: CURRENT_TAB_ID,
    });
  };

  return { remoteTyping, broadcastTyping };
}

export function useChatThreadsQuery(
  filters: { listingId?: string; buyerEmail?: string; sellerId?: string } = {},
) {
  useChatRealtimeSubscription();
  return useQuery({
    queryKey: ["chat", "threads", filters] as const,
    queryFn: ({ signal }) => chatApi.getChatThreads(filters, { signal }),
  });
}

export function useChatThreadByIdQuery(threadId: string | undefined) {
  useChatRealtimeSubscription(threadId);
  return useQuery({
    queryKey: queryKeys.chat.thread(threadId || ""),
    queryFn: ({ signal }) =>
      chatApi.getChatThreadById(threadId || "", { signal }),
    enabled: Boolean(threadId),
  });
}

export function useChatMutations() {
  const queryClient = useQueryClient();

  const invalidateChat = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chat.all });
    void queryClient.invalidateQueries({ queryKey: ["sellers"] });
  };

  const openThreadMutation = useMutation({
    mutationFn: (payload: {
      listingId: string;
      buyerName?: string;
      buyerEmail?: string;
      initialMessage?: string;
    }) => chatApi.openOrCreateChatThread(payload),
    onSuccess: invalidateChat,
  });

  const sendMessageMutation = useMutation({
    mutationFn: ({
      threadId,
      ...rest
    }: {
      threadId: string;
      senderRole: ChatParticipantRole;
      senderName?: string;
      senderEmail?: string;
      kind?: ChatMessageKind;
      text?: string;
      attachments?: ChatAttachment[];
      sharedListingId?: string;
      offerAmountUsd?: number;
      displayCurrency?: CurrencyCode;
    }) => chatApi.sendChatMessage(threadId, rest),
    onSuccess: invalidateChat,
  });

  const respondOfferMutation = useMutation({
    mutationFn: ({
      threadId,
      offerId,
      ...rest
    }: {
      threadId: string;
      offerId: string;
      action: "accept" | "counter" | "decline";
      actorRole: "buyer" | "seller";
      actorName?: string;
      counterAmountUsd?: number;
      displayCurrency?: CurrencyCode;
    }) => chatApi.respondToThreadOffer(threadId, offerId, rest),
    onSuccess: invalidateChat,
  });

  const markReadMutation = useMutation({
    mutationFn: ({
      threadId,
      readerRole,
    }: {
      threadId: string;
      readerRole: "buyer" | "seller";
    }) => chatApi.markChatThreadRead(threadId, readerRole),
    onSuccess: invalidateChat,
  });

  return {
    openThreadMutation,
    sendMessageMutation,
    respondOfferMutation,
    markReadMutation,
  };
}
