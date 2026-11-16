import type * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, in plain words. */
  description: React.ReactNode;
  confirmLabel: string;
  /** The dismiss button's text. */
  cancelLabel?: string;
  confirmVariant?: "default" | "destructive";
  /** Disables the buttons while the action runs. */
  isBusy?: boolean;
  /** Why the action failed; shown above the buttons. */
  error?: string | null;
  onConfirm: () => void;
}

/** Asks the user to confirm a destructive action before it runs. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "destructive",
  isBusy = false,
  error,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="outline"
            disabled={isBusy}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            disabled={isBusy}
            onClick={onConfirm}
          >
            {isBusy ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
