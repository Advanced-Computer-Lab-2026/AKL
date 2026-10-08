import { Search, X } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

interface StudentSearchProps {
  /** The search currently applied (from the URL). */
  value: string;
  /** Called with the trimmed text, a moment after typing stops. */
  onSearch: (value: string) => void;
}

const DEBOUNCE_MS = 300;
const MAX_LENGTH = 100;

/** Search all advising students by student ID, full name or GUC email (Req 37). */
export function StudentSearch({ value, onSearch }: StudentSearchProps) {
  const [draft, setDraft] = React.useState(value);
  const [appliedValue, setAppliedValue] = React.useState(value);
  const inputId = React.useId();
  const hintId = React.useId();

  // If the applied search changes from outside (back button, "Clear search"),
  // show it. A change that came from this box's own typing is left alone, so
  // spaces being typed aren't trimmed away mid-word.
  if (value !== appliedValue) {
    setAppliedValue(value);
    if (value !== draft.trim()) setDraft(value);
  }

  React.useEffect(() => {
    const next = draft.trim();
    if (next === value) return undefined;
    const timer = window.setTimeout(() => onSearch(next), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [draft, value, onSearch]);

  const clear = () => {
    setDraft("");
    onSearch("");
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-semibold">
        Search advising students
      </label>
      <div className="relative max-w-xl">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={inputId}
          type="search"
          inputMode="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && draft) {
              event.preventDefault();
              clear();
            }
          }}
          placeholder="Student ID (64-12345), name or GUC email"
          aria-describedby={hintId}
          className={cn(
            "h-11 w-full rounded-xl border border-input bg-card pr-11 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
            "[&::-webkit-search-cancel-button]:appearance-none",
          )}
        />
        {draft && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <p id={hintId} className="text-xs text-muted-foreground">
        Searches every advising student, yours and other advisors'.
      </p>
    </div>
  );
}
