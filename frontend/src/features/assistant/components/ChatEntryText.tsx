import type { ChatEntry } from "../types";

interface ChatEntryTextProps {
  entry: ChatEntry;
  /** How many characters of the reply are typed out. */
  shown: number;
}

/** One exchange in the bubble: the question in small type, then No'ta's answer. */
export function ChatEntryText({ entry, shown }: ChatEntryTextProps) {
  return (
    <>
      {entry.question && (
        <p className="text-xs font-semibold opacity-70">
          You asked: {entry.question}
        </p>
      )}
      <p className="whitespace-pre-line">{entry.reply.text.slice(0, shown)}</p>
    </>
  );
}
