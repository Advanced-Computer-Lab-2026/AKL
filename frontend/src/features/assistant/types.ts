/** How No'ta reacts to a reply: a happy hop, a worried shake, or a plain nod. */
export type ReplyMood = "ok" | "bad" | "plain";

/** Stage 5 pre-change snapshot attached to reversible tool replies ("Revert changes"). */
export interface AssistantRevertInfo {
  snapshotId: string;
  toolName: string;
  kind: "FRONTEND" | "BACKEND";
  beforeState: Record<string, unknown>;
  reverted?: boolean;
}

export interface AssistantLink {
  label: string;
  to: string;
}

export interface AssistantReply {
  text: string;
  mood: ReplyMood;
  /** A page the reply points to, shown as a link under the text. */
  link?: AssistantLink;
  /** Multiple inline action chips shown under the reply. */
  links?: AssistantLink[];
  /** Present when the reply applied a tool change that can be reverted. */
  revert?: AssistantRevertInfo;
  /**
   * Buttons drawn under the text: "break" is No'ta's menu of breathing
   * exercises and games; "check-in" is Yes / No thanks to "want me to check
   * if anything needs you?".
   */
  activity?: "break" | "check-in";
}

/** A change No'ta is waiting on: Confirm and Cancel under his latest reply. */
export interface PendingActionPrompt {
  confirmLabel: string;
  confirmVariant: "default" | "destructive";
  isBusy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** One exchange in the bubble: what was asked (none for the greeting) and the answer. */
export interface ChatEntry {
  id: number;
  question: string | null;
  reply: AssistantReply;
  pending?: boolean;
}

/** A page No'ta can point to, taken from the user's own navigation. */
export interface AssistantPage {
  label: string;
  to: string;
}
