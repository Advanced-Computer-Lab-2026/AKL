import type * as React from "react";

import { SectionCard } from "@/components/SectionCard";
import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";

interface IdentityCardProps {
  name: string;
  subtitle: string;
  /** Chips under the subtitle. */
  children?: React.ReactNode;
  className?: string;
}

export function IdentityCard({
  name,
  subtitle,
  children,
  className,
}: IdentityCardProps) {
  return (
    <SectionCard className={cn("justify-center md:col-span-2", className)}>
      <div className="flex flex-wrap items-center gap-5">
        <span
          aria-hidden="true"
          className="flex size-22 shrink-0 items-center justify-center rounded-full bg-course-1 text-3xl font-semibold text-course-1-foreground"
        >
          {initials(name)}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="font-heading text-3xl font-semibold">{name}</h2>
          <p className="text-base">{subtitle}</p>
          {children && <div className="flex flex-wrap gap-2">{children}</div>}
        </div>
      </div>
    </SectionCard>
  );
}
