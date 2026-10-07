import type * as React from "react";

import { cn } from "@/lib/utils";

interface SectionCardProps {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function SectionCard({
  title,
  aside,
  className,
  children,
}: SectionCardProps) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6",
        className,
      )}
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
