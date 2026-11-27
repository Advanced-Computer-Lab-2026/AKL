import { useRef, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { withdrawScheduleRequest } from "../api";

interface WithdrawScheduleRequestButtonProps {
  kind: "swap" | "slot-change";
  requestId: string;
  disabled?: boolean;
  onWithdrawn: () => void;
}

/** Confirmation and feedback shared by student schedule-request withdrawals. */
export function WithdrawScheduleRequestButton({
  kind,
  requestId,
  disabled = false,
  onWithdrawn,
}: WithdrawScheduleRequestButtonProps) {
  const { token } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const inFlight = useRef(false);

  const withdraw = async () => {
    if (!token || inFlight.current || disabled) return;
    inFlight.current = true;
    setIsSaving(true);
    try {
      await withdrawScheduleRequest(token, kind, requestId);
      setIsOpen(false);
      toast.success(
        kind === "swap"
          ? "Swap request deleted."
          : "Slot-change request withdrawn.",
      );
      onWithdrawn();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't withdraw the request. Please try again.",
      );
      if (error instanceof ApiError && [404, 409].includes(error.status)) {
        setIsOpen(false);
        onWithdrawn();
      }
    } finally {
      inFlight.current = false;
      setIsSaving(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={disabled || isSaving}
        onClick={() => setIsOpen(true)}
      >
        {kind === "swap" ? "Delete request" : "Withdraw request"}
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!inFlight.current) setIsOpen(open);
        }}
        title={
          kind === "swap"
            ? "Delete this swap request?"
            : "Withdraw this slot-change request?"
        }
        description={
          kind === "swap"
            ? "Your current schedule will stay the same. Other students will no longer be able to complete this request."
            : "Your assigned slot will stay the same. Your advisor or coordinator will no longer need to respond to this request."
        }
        confirmLabel={kind === "swap" ? "Delete request" : "Withdraw request"}
        cancelLabel="Keep request"
        isBusy={isSaving}
        onConfirm={() => void withdraw()}
      />
    </>
  );
}
