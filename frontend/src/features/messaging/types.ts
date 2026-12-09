export type ConversationType = "DIRECT" | "PEER_SESSION";
export type ConversationState = "ACTIVE" | "LEFT" | "DELETED";

/** One line of the chat list. */
export interface Conversation {
  id: string;
  type: ConversationType;
  title: string;
  subtitle: string;
  sessionId: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unread: number;
  state: ConversationState;
  canPost: boolean;
  /** Why nobody can send any more, when `canPost` is false. */
  closedMessage: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface MessagePage {
  messages: ChatMessage[];
  /** True while older messages are left to load. */
  hasMore: boolean;
}

/** Which chat to open when the page is reached from a link elsewhere in the app. */
export interface OpenChatTarget {
  sessionId?: string;
  studentId?: string;
  /** Students: open the chat with their own advisor. */
  advisor?: boolean;
}
