export const CHAT_BROADCAST_CHANNEL = "rabbit-marketplace-chat-v1";

export type ChatRealtimeEvent =
  | {
      type: "thread_updated";
      threadId: string;
      senderTabId: string;
      timestamp: string;
    }
  | {
      type: "typing";
      threadId: string;
      senderRole: "buyer" | "seller";
      senderName: string;
      isTyping: boolean;
      senderTabId: string;
    }
  | {
      type: "read_receipt";
      threadId: string;
      readerRole: "buyer" | "seller";
      senderTabId: string;
    };

export const CURRENT_TAB_ID = `tab-${Math.random().toString(36).slice(2, 10)}`;

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
  }
  return sharedChannel;
}

export function publishChatEvent(event: ChatRealtimeEvent): void {
  try {
    getChannel()?.postMessage(event);
  } catch {
    // Ignore errors in restricted environments.
  }
}

export function subscribeChatEvents(
  listener: (event: ChatRealtimeEvent) => void,
): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
  channel.onmessage = (msg: MessageEvent<ChatRealtimeEvent>) => {
    if (msg.data && typeof msg.data === "object" && "type" in msg.data) {
      listener(msg.data);
    }
  };
  return () => {
    channel.close();
  };
}
