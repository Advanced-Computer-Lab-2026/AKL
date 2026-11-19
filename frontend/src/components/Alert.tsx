import { Info } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { getNotificationPopupsEnabled } from "@/lib/preferences";
import { cn } from "@/lib/utils";

interface AlertProps {
  /** "error" and "success" show a toast and render nothing; "info" is a static note. */
  variant?: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}

/**
 * Errors and successes appear as a toast when this mounts (or its text changes);
 * "info" stays inline for notes and empty states.
 * When popups are disabled in preferences, toast popups are suppressed and messages render inline.
 */
export function Alert({ variant = "error", children, className }: AlertProps) {
  // Elements are new on every render, so only text re-triggers the toast.
  const text = typeof children === "string" ? children : null;
  const popupsEnabled = getNotificationPopupsEnabled();

  React.useEffect(() => {
    if (variant === "info" || !popupsEnabled) return;
    // Same id = same toast, so StrictMode's double effect run and repeats show once.
    toast[variant](children, { id: `${variant}:${text ?? ""}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, text, popupsEnabled]);

  if (variant !== "info" && popupsEnabled) return null;

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        variant === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive dark:text-red-400"
          : "border-border bg-muted text-foreground",
        className,
      )}
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
