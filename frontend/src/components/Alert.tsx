import { Info } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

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
 */
export function Alert({ variant = "error", children, className }: AlertProps) {
  // Elements are new on every render, so only text re-triggers the toast.
  const text = typeof children === "string" ? children : null;

  React.useEffect(() => {
    if (variant === "info") return;
    // Same id = same toast, so StrictMode's double effect run and repeats show once.
    toast[variant](children, { id: `${variant}:${text ?? ""}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, text]);

  if (variant !== "info") return null;

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border border-border bg-muted px-3 py-2.5 text-sm text-foreground",
        className,
      )}
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
