import type * as React from "react";

import { cn } from "@/lib/utils";

type StatusPillTone =
  | "default"
  | "active"
  | "muted"
  | "published"
  | "unpublished";

interface StatusPillProps {
  /** `active` stands out (current/live), `muted` recedes (past/inactive). */
  tone?: StatusPillTone;
  className?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<StatusPillTone, string> = {
  default: "bg-pill text-pill-foreground",
  active: "bg-primary text-primary-foreground",
  muted: "bg-muted text-muted-foreground",
  published: "bg-pill text-pill-foreground border border-border/40",
  unpublished: "bg-pill-urgent text-pill-urgent-foreground border border-border/40",
};

/** Small rounded label for a status, coloured from the palette tokens. */
export function StatusPill({
  tone = "default",
  className,
  children,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
