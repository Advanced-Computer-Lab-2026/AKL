import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { withdrawExtraHoursRequest } from "../api";

interface WithdrawRequestFormProps {
  requestId: string;
  /** Called once withdrawn, so the list can reload. */
  onWithdrawn: () => void;
  /** Tells the dialog not to close while the withdrawal is being saved. */
  onBusyChange: (isBusy: boolean) => void;
}

/**
 * #96: the advisor who submitted a request withdraws it while it is still
 * pending. Once the coordinator decides, it can no longer be withdrawn.
 */
export function WithdrawRequestForm({
  requestId,
  onWithdrawn,
  onBusyChange,
}: WithdrawRequestFormProps) {
  const { token } = useAuth();
  const [isConfirming, setIsConfirming] = React.useState(false);
  const { isSaving, error, submit } = useFormSubmit();

  const withdraw = () => {
    if (!token) return;
    onBusyChange(true);
    void submit(async () => {
      try {
        await withdrawExtraHoursRequest(token, requestId);
      } finally {
        onBusyChange(false);
      }
      toast.success("Request withdrawn.");
      onWithdrawn();
    });
  };

  return (
    <section aria-label="Withdraw" className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        You can withdraw this request until the coordinator decides on it.
      </p>
      {error && <Alert>{error}</Alert>}
      {isConfirming ? (
        <div className="flex flex-col gap-3">
          <p className="font-semibold">
            Withdraw this request? This can&apos;t be undone.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={() => setIsConfirming(false)}
            >
              Keep request
            </Button>
            <Button
              variant="destructive"
              disabled={isSaving}
              onClick={withdraw}
            >
              {isSaving ? "Withdrawing…" : "Withdraw"}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          className="self-end"
          onClick={() => setIsConfirming(true)}
        >
          Withdraw request
        </Button>
      )}
    </section>
  );
}
