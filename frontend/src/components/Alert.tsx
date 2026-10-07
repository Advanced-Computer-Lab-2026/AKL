import { CircleAlert, Info } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

interface AlertProps {
  variant?: "error" | "info";
  children: React.ReactNode;
  className?: string;
}

/**
 * Inline message box. Put it inside an aria-live region so screen readers
 * announce it when it appears.
 */
export function Alert({ variant = "error", children, className }: AlertProps) {
  const Icon = variant === "error" ? CircleAlert : Info;

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        variant === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-muted text-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
