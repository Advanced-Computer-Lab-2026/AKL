import type * as React from "react";

import { cn } from "@/lib/utils";

type StatusPillTone = "default" | "active" | "muted";

interface StatusPillProps {
  /** `active` stands out (current/live), `muted` recedes (past/inactive). */
  tone?: StatusPillTone;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<StatusPillTone, string> = {
  default: "bg-pill text-pill-foreground",
  active: "bg-primary text-primary-foreground",
  muted: "bg-muted text-muted-foreground",
};

/** Small rounded label for a status, coloured from the palette tokens. */
export function StatusPill({ tone = "default", children }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold",
        TONE_CLASSES[tone],
      )}
    >
      {children}
    </span>
  );
}
