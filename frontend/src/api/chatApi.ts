import { apiFetch, type ApiRequestOptions } from "./client.ts";
import type { CurrencyCode } from "../types/listing.ts";
import type {
  ChatAttachment,
  ChatMessage,
  ChatMessageKind,
  ChatParticipantRole,
  ChatThread,
} from "../types/chat.ts";

export function getChatThreads(
  filters: { listingId?: string; buyerEmail?: string; sellerId?: string } = {},
  options: ApiRequestOptions = {},
): Promise<ChatThread[]> {
  const sp = new URLSearchParams();
  if (filters.listingId) sp.set("listingId", filters.listingId);
  if (filters.buyerEmail) sp.set("buyerEmail", filters.buyerEmail);
  if (filters.sellerId) sp.set("sellerId", filters.sellerId);
  const qs = sp.toString();
  return apiFetch<ChatThread[]>(`/api/chat/threads${qs ? `?${qs}` : ""}`, options);
}

export function getChatThreadById(
  threadId: string,
  options: ApiRequestOptions = {},
): Promise<ChatThread> {
  return apiFetch<ChatThread>(
    `/api/chat/threads/${encodeURIComponent(threadId)}`,
    options,
  );
}

export function openOrCreateChatThread(
  payload: {
    listingId: string;
    buyerName?: string;
    buyerEmail?: string;
    initialMessage?: string;
  },
  options: ApiRequestOptions = {},
): Promise<ChatThread> {
  return apiFetch<ChatThread>("/api/chat/threads", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}

export function sendChatMessage(
  threadId: string,
  payload: {
    senderRole: ChatParticipantRole;
    senderName?: string;
    senderEmail?: string;
    kind?: ChatMessageKind;
    text?: string;
    attachments?: ChatAttachment[];
    sharedListingId?: string;
    offerAmountUsd?: number;
    displayCurrency?: CurrencyCode;
  },
  options: ApiRequestOptions = {},
): Promise<{ thread: ChatThread; message: ChatMessage }> {
  return apiFetch<{ thread: ChatThread; message: ChatMessage }>(
    `/api/chat/threads/${encodeURIComponent(threadId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export function respondToThreadOffer(
  threadId: string,
  offerId: string,
  payload: {
    action: "accept" | "counter" | "decline";
    actorRole: "buyer" | "seller";
    actorName?: string;
    counterAmountUsd?: number;
    displayCurrency?: CurrencyCode;
  },
  options: ApiRequestOptions = {},
): Promise<ChatThread> {
  return apiFetch<ChatThread>(
    `/api/chat/threads/${encodeURIComponent(threadId)}/offers/${encodeURIComponent(offerId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      ...options,
    },
  );
}

export function markChatThreadRead(
  threadId: string,
  readerRole: "buyer" | "seller",
  options: ApiRequestOptions = {},
): Promise<ChatThread> {
  return apiFetch<ChatThread>(
    `/api/chat/threads/${encodeURIComponent(threadId)}/read`,
    {
      method: "PATCH",
      body: JSON.stringify({ readerRole }),
      ...options,
    },
  );
}
