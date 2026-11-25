import type * as React from "react";

import { cn } from "@/lib/utils";

import { CatIllustration, type CatVariant } from "./CatIllustration";

interface EmptyStateProps {
  /** What this is, in a few words: "Nothing to do" or "Page not found". */
  title: string;
  /** What happened and, where useful, what to do. */
  message?: string;
  /** The cat's pose: asleep for nothing to do, lost for a page that isn't there. */
  variant?: CatVariant;
  /** Actions, e.g. a button back home. */
  children?: React.ReactNode;
  className?: string;
}

/** A calm, friendly page or panel for "nothing here" and "not found". */
export function EmptyState({
  title,
  message,
  variant = "sleeping",
  children,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 px-5 py-10 text-center",
        className,
      )}
    >
      <CatIllustration variant={variant} />
      <div className="flex max-w-md flex-col gap-1.5">
        <h2 className="font-heading text-xl font-semibold text-balance">
          {title}
        </h2>
        {message && (
          <p className="text-base text-pretty text-muted-foreground">
            {message}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
