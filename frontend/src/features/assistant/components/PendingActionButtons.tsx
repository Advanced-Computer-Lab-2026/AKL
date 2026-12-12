import { Button } from "@/components/ui/button";

import type { PendingActionPrompt } from "../types";

interface PendingActionButtonsProps {
  prompt: PendingActionPrompt;
}

/**
 * Confirm and Cancel under the reply where No'ta asks before changing
 * anything. Nothing runs until the user presses Confirm.
 */
export function PendingActionButtons({ prompt }: PendingActionButtonsProps) {
  return (
    <div className="flex flex-col gap-2 pt-1">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={prompt.confirmVariant}
          disabled={prompt.isBusy}
          onClick={prompt.onConfirm}
        >
          {prompt.isBusy ? "Working…" : prompt.confirmLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={prompt.isBusy}
          onClick={prompt.onCancel}
        >
          Cancel
        </Button>
      </div>
      {prompt.error && (
        <p role="alert" className="text-xs text-destructive">
          {prompt.error}
        </p>
      )}
    </div>
  );
}
