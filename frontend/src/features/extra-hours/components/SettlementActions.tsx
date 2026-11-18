import * as React from "react";

import { Button } from "@/components/ui/button";

import { DeferChargeDialog } from "./DeferChargeDialog";
import { PayNowDialog } from "./PayNowDialog";

type Choice = "pay" | "defer";

interface SettlementActionsProps {
  requestId: string;
  amountCents: number;
  /** Called once settled, so the list can reload. */
  onSettled: () => void;
}

/**
 * #90: the student chooses to pay an approved charge now (#91) or add it to
 * their next installment (#92). The request stays Awaiting payment choice
 * until one of them is confirmed in its dialog.
 */
export function SettlementActions({
  requestId,
  amountCents,
  onSettled,
}: SettlementActionsProps) {
  const [openDialog, setOpenDialog] = React.useState<Choice | null>(null);
  const setOpen = (dialog: Choice) => (isOpen: boolean) =>
    setOpenDialog(isOpen ? dialog : null);

  return (
    <div
      role="group"
      aria-label="Settle this charge"
      className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-4"
    >
      <Button variant="outline" onClick={() => setOpenDialog("defer")}>
        Add to next installment
      </Button>
      <Button variant="success" onClick={() => setOpenDialog("pay")}>
        Pay now
      </Button>
      <PayNowDialog
        requestId={requestId}
        amountCents={amountCents}
        open={openDialog === "pay"}
        onOpenChange={setOpen("pay")}
        onSettled={onSettled}
      />
      <DeferChargeDialog
        requestId={requestId}
        amountCents={amountCents}
        open={openDialog === "defer"}
        onOpenChange={setOpen("defer")}
        onSettled={onSettled}
      />
    </div>
  );
}
