import * as React from "react";

import { Button } from "@/components/ui/button";

import { DeferChargeDialog } from "./DeferChargeDialog";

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
  const [isDeferring, setIsDeferring] = React.useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4">
      <Button variant="outline" onClick={() => setIsDeferring(true)}>
        Add to next installment
      </Button>
      <DeferChargeDialog
        requestId={requestId}
        amountCents={amountCents}
        open={isDeferring}
        onOpenChange={setIsDeferring}
        onSettled={onSettled}
      />
    </div>
  );
}
