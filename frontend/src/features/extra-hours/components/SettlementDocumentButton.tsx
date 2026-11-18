import * as React from "react";

import { Button } from "@/components/ui/button";

import type { SettlementOption } from "../types";
import { SettlementDocumentDialog } from "./SettlementDocumentDialog";

interface SettlementDocumentButtonProps {
  requestId: string;
  amountCents: number;
  settlementOption: SettlementOption;
  /** "sm" fits a table row. */
  size?: "default" | "sm";
}

/** Opens the receipt of a paid charge, or the confirmation of a deferred one (#94). */
export function SettlementDocumentButton({
  requestId,
  amountCents,
  settlementOption,
  size = "default",
}: SettlementDocumentButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const isDeferred = settlementOption === "INSTALLMENT";

  return (
    <>
      <Button variant="outline" size={size} onClick={() => setIsOpen(true)}>
        {isDeferred ? "View confirmation" : "View receipt"}
      </Button>
      <SettlementDocumentDialog
        requestId={requestId}
        amountCents={amountCents}
        isDeferred={isDeferred}
        open={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}
