import { Search, X } from "lucide-react";
import * as React from "react";

import { FilterPopover } from "@/components/FilterPopover";

interface SearchFilterBarProps {
  /** The search applied now (from the page's state or URL). */
  searchValue: string;
  /**
   * Called with the new search. Without `debounceMs` it's called on every
   * keystroke with the raw text; with it, once typing pauses, trimmed (and
   * then it should be a stable function, e.g. from useCallback).
   */
  onSearch: (value: string) => void;
  /** Accessible name of the search box. */
  searchLabel: string;
  placeholder: string;
  debounceMs?: number;
  maxLength?: number;
  /** Omit on lists that have a search but no filters. */
  filters?: {
    /** Filters set, plus the search if there is one. */
    activeCount: number;
    /** Resets every filter and the search. */
    onClear: () => void;
    /** The filter fields shown in the panel. */
    panel: React.ReactNode;
  };
  /** Extra buttons before the filter button (e.g. "My students"). */
  actions?: React.ReactNode;
}

/**
 * The search and filter area every list shares: one long search box in a white
 * container and, beside it (not inside it), the filter button that opens the
 * panel, plus any quick-filter buttons.
 */
export function SearchFilterBar({
  searchValue,
  onSearch,
  searchLabel,
  placeholder,
  debounceMs = 0,
  maxLength,
  filters,
  actions,
}: SearchFilterBarProps) {
  const [draft, setDraft] = React.useState(searchValue);
  const inputId = React.useId();

  // Show a search that changed from outside (back button, "Clear filters"),
  // but leave the box alone when the change came from its own typing.
  const [seenValue, setSeenValue] = React.useState(searchValue);
  if (searchValue !== seenValue) {
    setSeenValue(searchValue);
    if (searchValue !== draft && searchValue !== draft.trim()) {
      setDraft(searchValue);
    }
  }

  React.useEffect(() => {
    if (debounceMs === 0) return undefined;
    const next = draft.trim();
    if (next === searchValue) return undefined;
    const timer = window.setTimeout(() => onSearch(next), debounceMs);
    return () => window.clearTimeout(timer);
  }, [draft, searchValue, onSearch, debounceMs]);

  const change = (value: string) => {
    setDraft(value);
    if (debounceMs === 0) onSearch(value);
  };

  const clear = () => {
    setDraft("");
    onSearch("");
  };

  return (
    <div role="search" className="flex flex-wrap items-stretch gap-2">
      <div className="relative flex h-14 min-w-64 flex-1 items-center rounded-2xl border border-border bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={inputId}
          type="search"
          aria-label={searchLabel}
          inputMode="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={maxLength}
          value={draft}
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && draft) {
              event.preventDefault();
              clear();
            }
          }}
          placeholder={placeholder}
          className="h-full w-full rounded-2xl bg-transparent pr-12 pl-11 text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
        />
        {draft && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {actions}

      {filters && (
        <FilterPopover
          activeCount={filters.activeCount}
          onClear={filters.onClear}
        >
          {filters.panel}
        </FilterPopover>
      )}
    </div>
  );
}
