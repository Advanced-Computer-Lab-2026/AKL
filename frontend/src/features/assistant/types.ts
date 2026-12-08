/** How No'ta reacts to a reply: a happy hop, a worried shake, or a plain nod. */
export type ReplyMood = "ok" | "bad" | "plain";

export interface AssistantReply {
  text: string;
  mood: ReplyMood;
  /** A page the reply points to, shown as a link under the text. */
  link?: { label: string; to: string };
}

/** One exchange in the bubble: what was asked (none for the greeting) and the answer. */
export interface ChatEntry {
  id: number;
  question: string | null;
  reply: AssistantReply;
}

/** A page No'ta can point to, taken from the user's own navigation. */
export interface AssistantPage {
  label: string;
  to: string;
}
