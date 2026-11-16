import * as React from "react";

import { Button } from "@/components/ui/button";

import { formatEgp } from "../requestRules";
import { DeferChargeDialog } from "./DeferChargeDialog";
import { PayNowDialog } from "./PayNowDialog";

type Choice = "pay" | "defer";

interface ChoiceOptionProps {
  title: string;
  description: string;
  action: React.ReactNode;
}

/** One way to settle, with what it means and the button that starts it. */
function ChoiceOption({ title, description, action }: ChoiceOptionProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-container border border-border p-4">
      <div className="flex flex-col gap-1">
        <h4 className="font-semibold">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

interface SettlementActionsProps {
  requestId: string;
  amountCents: number;
  /** Called once settled, so the list can reload. */
  onSettled: () => void;
}

/**
 * #90: the student chooses to pay an approved charge now (#91) or add it to
 * their next installment (#92). The request stays Awaiting payment choice
 * until one of them is confirmed.
 */
export function SettlementActions({
  requestId,
  amountCents,
  onSettled,
}: SettlementActionsProps) {
  const [openDialog, setOpenDialog] = React.useState<Choice | null>(null);
  const setOpen = (dialog: Choice) => (isOpen: boolean) =>
    setOpenDialog(isOpen ? dialog : null);
  const headingId = `settle-${requestId}`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border px-5 py-4"
    >
      <div className="flex flex-col gap-1">
        <h3 id={headingId} className="font-semibold">
          Choose how to settle {formatEgp(amountCents)}
        </h3>
        <p className="text-sm text-muted-foreground">
          This request stays awaiting your choice until you confirm one.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ChoiceOption
          title="Pay now"
          description="From your wallet. Your extra hours are activated once it's paid."
          action={<Button onClick={() => setOpenDialog("pay")}>Pay now</Button>}
        />
        <ChoiceOption
          title="Next installment"
          description="Added to your next university installment. Your extra hours are activated straight away."
          action={
            <Button variant="outline" onClick={() => setOpenDialog("defer")}>
              Add to next installment
            </Button>
          }
        />
      </div>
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
    </section>
  );
}
