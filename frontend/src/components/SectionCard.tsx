import type * as React from "react";

import { cn } from "@/lib/utils";

interface SectionCardProps {
  /** Usually text; can carry a small control beside it, e.g. an info tip. */
  title?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  /** For linking or scrolling to the card. */
  id?: string;
  children: React.ReactNode;
}

export function SectionCard({
  title,
  aside,
  className,
  id,
  children,
}: SectionCardProps) {
  return (
    <section
      id={id}
      className={cn(
        "flex min-h-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6",
        className,
      )}
    >
      {(title || aside) && (
        <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 className="font-heading text-xl font-semibold">{title}</h2>
          )}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}
