import * as React from "react";
import { Square } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { Suggestion } from "../pages";
import { revealDelay } from "../reveal";

interface AskBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  suggestions?: readonly Suggestion[];
  isThinking?: boolean;
  onAsk: (question: string) => void;
  onStop?: () => void;
}

/** Message input box at the bottom of the assistant panel. */
export function AskBar({
  inputRef,
  isThinking = false,
  onAsk,
  onStop,
}: AskBarProps) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isThinking) return;
    const input = inputRef.current;
    if (!input) return;
    onAsk(input.value);
    input.value = "";
  }

  return (
    <div
      className="notta-reveal border-t border-border/60 bg-card"
      style={revealDelay(60)}
    >
      <form
        className="flex gap-2 px-4 py-3"
        autoComplete="off"
        onSubmit={handleSubmit}
      >
        <input
          ref={inputRef}
          type="text"
          aria-label="Message No'ta"
          placeholder="Ask No'ta anything…"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-control border border-input bg-background px-3 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        {isThinking && onStop ? (
          <Button
            type="button"
            variant="secondary"
            onClick={onStop}
            className="h-11 gap-1.5 px-4 text-base"
          >
            <Square className="size-3.5 fill-current" aria-hidden="true" />
            Stop
          </Button>
        ) : (
          <Button type="submit" className="h-11 px-4 text-base">
            Send
          </Button>
        )}
      </form>
    </div>
  );
}
