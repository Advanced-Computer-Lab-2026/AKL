import type * as React from "react";

import { cn } from "@/lib/utils";

type StatusPillTone =
  | "default"
  | "active"
  | "muted"
  | "on"
  | "off";

interface StatusPillProps {
  /** `active` stands out (current/live), `muted` recedes (past). `on`/`off` are for done/undone states
  (published, active, available). */
  tone?: StatusPillTone;
  className?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<StatusPillTone, string> = {
  default: "bg-pill text-pill-foreground",
  active: "bg-primary text-primary-foreground",
  muted: "bg-muted text-muted-foreground",
  on: "bg-course-1 text-course-1-foreground",
  off: "bg-failed text-failed-foreground",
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
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors duration-(--motion-medium) motion-reduce:transition-none",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
