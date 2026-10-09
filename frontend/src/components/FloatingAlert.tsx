import { CircleAlert, X } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

interface FloatingAlertProps {
  message: string | null;
  onDismiss: () => void;
  autoDismissMs?: number;
  className?: string;
}

export function FloatingAlert({
  message,
  onDismiss,
  autoDismissMs = 7000,
  className,
}: FloatingAlertProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, autoDismissMs);
    return () => clearTimeout(timer);
  }, [message, autoDismissMs, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        "fixed bottom-6 right-6 z-50 flex max-w-md items-start gap-3 rounded-xl border border-destructive/40 bg-card p-4 text-card-foreground shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-5",
        className
      )}
    >
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="flex-1 text-sm font-medium leading-relaxed text-destructive">
        {message}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        title="Dismiss alert"
      >
        <X className="size-4" />
        <span className="sr-only">Close alert</span>
      </button>
    </div>
  );
}
