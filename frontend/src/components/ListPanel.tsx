import type * as React from "react";

import { cn } from "@/lib/utils";

interface ListPanelProps {
  /** Names the list for screen readers, and is its heading unless hidden. */
  title: string;
  /**
   * Set to false when the page already says what the list is. Then the header
   * shows only the description, as the list's count (e.g. "17 students").
   */
  isTitleVisible?: boolean;
  /** A short line under the title, e.g. "17 students". Announced when it changes. */
  description?: React.ReactNode;
  /** Shown at the right of the header. */
  aside?: React.ReactNode;
  /** True while a new page or result is loading. */
  isBusy?: boolean;
  /** Below the list, e.g. the Pagination. */
  footer?: React.ReactNode;
  className?: string;
  /** For scrolling the list into view (e.g. after changing page). */
  ref?: React.Ref<HTMLElement>;
  children: React.ReactNode;
}

/** The container every list sits in: a titled card with the list and a footer. */
export function ListPanel({
  title,
  isTitleVisible = true,
  description,
  aside,
  isBusy = false,
  footer,
  className,
  ref,
  children,
}: ListPanelProps) {
  return (
    <section
      ref={ref}
      aria-label={title}
      aria-busy={isBusy}
      className={cn(
        "flex flex-col scroll-mt-4 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground",
        className,
      )}
    >
      <header
        className={cn(
          "flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3",
          // Nothing to see, so keep only the screen-reader heading.
          !isTitleVisible && !description && !aside && "sr-only",
        )}
      >
        <div>
          <h2
            className={cn(
              "font-heading text-xl font-semibold",
              !isTitleVisible && "sr-only",
            )}
          >
            {title}
          </h2>
          {description && (
            <p
              className={cn(
                isTitleVisible
                  ? "text-sm text-muted-foreground"
                  : "text-base font-semibold",
              )}
              aria-live="polite"
            >
              {description}
            </p>
          )}
        </div>
        {aside}
      </header>
      {children}
      {footer && (
        <footer className="border-t border-border px-5 py-3">{footer}</footer>
      )}
    </section>
  );
}
