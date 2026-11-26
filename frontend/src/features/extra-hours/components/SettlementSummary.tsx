import { formatDate } from "@/lib/dateTime";

import { SETTLEMENT_OPTION_LABEL } from "../labels";
import type { Settlement } from "../types";
import { SettlementDocumentButton } from "./SettlementDocumentButton";

/** The end of a long reference is enough here; the receipt has it in full. */
function ShortReference({ value }: { value: string }) {
  return (
    <span title={value} className="tabular-nums">
      {value.length > 10 ? `…${value.slice(-8)}` : value}
    </span>
  );
}

interface SettlementSummaryProps {
  requestId: string;
  amountCents: number;
  settlement: Settlement;
}

/**
 * #97 on the request's card, in one line: how it was settled, when, and the
 * reference or installment; and its receipt or confirmation (#94). The
 * status is the card's pill, so it isn't repeated here.
 */
export function SettlementSummary({
  requestId,
  amountCents,
  settlement,
}: SettlementSummaryProps) {
  const isDeferred = settlement.method === "INSTALLMENT";
  const reference = isDeferred
    ? settlement.installmentReference
    : settlement.reference;
  const parts = [
    <span key="method" className="font-semibold text-foreground">
      {SETTLEMENT_OPTION_LABEL[settlement.method]}
    </span>,
    reference && <ShortReference key="ref" value={reference} />,
    isDeferred && settlement.dueDate && (
      <span key="due">Due {formatDate(settlement.dueDate)}</span>
    ),
    settlement.settledAt && (
      <span key="settled">
        {isDeferred ? "Confirmed" : "Paid"} {formatDate(settlement.settledAt)}
      </span>
    ),
    settlement.reversedAt && (
      <span key="reversed">
        {isDeferred ? "Cancelled" : "Refunded"}{" "}
        {formatDate(settlement.reversedAt)}
      </span>
    ),
  ].filter(Boolean);

  return (
    <section aria-label="Settlement" className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
        {parts.map((part, index) => (
          <span key={index} className="contents">
            {index > 0 && <span aria-hidden="true">·</span>}
            {part}
          </span>
        ))}
      </p>
      <div className="flex justify-end">
        <SettlementDocumentButton
          size="sm"
          requestId={requestId}
          amountCents={settlement.amountCents ?? amountCents}
          settlementOption={settlement.method}
        />
      </div>
    </section>
  );
}
