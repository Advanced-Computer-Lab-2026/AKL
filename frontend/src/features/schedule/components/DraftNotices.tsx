import type * as React from "react";
import { CircleAlert, Info, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DraftNotice {
  id: string;
  /** "error" blocks saving or marking ready; "info" is just good to know. */
  tone: "error" | "info";
  text: React.ReactNode;
  /** A fix for the notice, e.g. untick the course. */
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
}

/** Everything wrong or worth knowing about the draft, in one card instead of a stack of boxes. */
export function DraftNotices({ notices }: { notices: DraftNotice[] }) {
  if (notices.length === 0) return null;
  // Errors first.
  const sorted = [...notices].sort(
    (a, b) => Number(b.tone === "error") - Number(a.tone === "error"),
  );
  return (
    <ul
      aria-label="Draft notices"
      className="divide-y divide-border border-t border-border text-sm"
    >
      {sorted.map(({ id, tone, text, action, onDismiss }) => {
        const Icon = tone === "error" ? CircleAlert : Info;
        return (
          <li
            key={id}
            role={tone === "error" ? "alert" : undefined}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <Icon
              aria-hidden
              className={cn(
                "size-4 shrink-0",
                tone === "error" ? "text-destructive" : "text-muted-foreground",
              )}
            />
            <p className="min-w-0 flex-1">{text}</p>
            {action && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={action.onClick}
              >
                {action.label}
              </Button>
            )}
            {onDismiss && (
              <button
                type="button"
                aria-label="Dismiss"
                className="shrink-0 rounded-sm opacity-70 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={onDismiss}
              >
                <X className="size-4" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
