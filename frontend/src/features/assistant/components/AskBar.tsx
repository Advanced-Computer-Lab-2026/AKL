import * as React from "react";

import { Button } from "@/components/ui/button";

import type { Suggestion } from "../pages";
import { revealDelay } from "../reveal";

interface AskBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  suggestions: readonly Suggestion[];
  onAsk: (question: string) => void;
}

/** Starter-question chips and the message box under No'ta's stage. */
export function AskBar({ inputRef, suggestions, onAsk }: AskBarProps) {
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = inputRef.current;
    if (!input) return;
    onAsk(input.value);
    input.value = "";
  }

  function handleSuggestion(question: string) {
    const input = inputRef.current;
    if (input) input.value = "";
    onAsk(question);
    input?.focus();
  }

  return (
    <div className="notta-reveal bg-card" style={revealDelay(60)}>
      <div className="flex gap-2 px-4 pt-3">
        {suggestions.map((s, i) => (
          <Button
            key={s.label}
            type="button"
            variant="secondary"
            size="sm"
            className="notta-reveal font-semibold"
            style={revealDelay(170 + i * 45)}
            onClick={() => handleSuggestion(s.question)}
          >
            {s.label}
          </Button>
        ))}
      </div>
      <form
        className="flex gap-2 px-4 pt-2 pb-4"
        autoComplete="off"
        onSubmit={handleSubmit}
      >
        <input
          ref={inputRef}
          type="text"
          aria-label="Message No'ta"
          placeholder="Ask where to find something…"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-control border border-input bg-background px-3 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        <Button type="submit" className="h-11 px-4 text-base">
          Send
        </Button>
      </form>
    </div>
  );
}
