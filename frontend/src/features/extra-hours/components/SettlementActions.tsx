import * as React from "react";

import { Button } from "@/components/ui/button";

import { DeferChargeDialog } from "./DeferChargeDialog";
import { PayNowDialog } from "./PayNowDialog";

interface SettlementActionsProps {
  requestId: string;
  amountCents: number;
  /** Called once settled, so the list can reload. */
  onSettled: () => void;
}

/** How the student settles an approved request awaiting their choice. */
export function SettlementActions({
  requestId,
  amountCents,
  onSettled,
}: SettlementActionsProps) {
  const [openDialog, setOpenDialog] = React.useState<"pay" | "defer" | null>(
    null,
  );
  const setOpen = (dialog: "pay" | "defer") => (isOpen: boolean) =>
    setOpenDialog(isOpen ? dialog : null);

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4">
      <Button onClick={() => setOpenDialog("pay")}>Pay now</Button>
      <Button variant="outline" onClick={() => setOpenDialog("defer")}>
        Add to next installment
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
