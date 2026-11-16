import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { settleExtraHoursRequest } from "../api";
import { formatEgp } from "../requestRules";

interface DeferChargeDialogProps {
  requestId: string;
  amountCents: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once deferred, so the list can reload. */
  onSettled: () => void;
}

/**
 * #92: the student confirms that an approved charge goes on their next
 * university installment. That creates an outstanding charge and activates
 * the hours and courses at once; nothing is charged to the wallet or a card.
 */
export function DeferChargeDialog({
  requestId,
  amountCents,
  open,
  onOpenChange,
  onSettled,
}: DeferChargeDialogProps) {
  const { token } = useAuth();
  const { isSaving, error, submit, reset } = useFormSubmit();
  const amount = formatEgp(amountCents);

  const confirm = () => {
    if (!token) return;
    void submit(async () => {
      await settleExtraHoursRequest(token, requestId, "INSTALLMENT");
      toast.success(
        `${amount} added to your next installment. Your extra hours are active.`,
      );
      onOpenChange(false);
      onSettled();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSaving) return;
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Add to your next installment?"
    >
      <div className="flex flex-col gap-4 text-sm">
        <p>
          <span className="font-semibold">{amount}</span> will be added to your
          next university installment as an outstanding charge.
        </p>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-muted-foreground">
          <li>Your extra hours and courses are activated straight away.</li>
          <li>Nothing is taken from your wallet or charged to a card.</li>
          <li>You pay it with your next installment.</li>
        </ul>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button disabled={isSaving} onClick={confirm}>
            {isSaving ? "Adding…" : "Add to next installment"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
