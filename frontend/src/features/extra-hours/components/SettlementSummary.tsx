import type * as React from "react";

import { SETTLEMENT_OPTION_LABEL } from "../labels";
import type { Settlement } from "../types";
import { SettlementDocumentButton } from "./SettlementDocumentButton";

/** "16 Nov 2026" */
const formatDate = (iso: string | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

/** The end of a long reference is enough here; the receipt has it in full. */
function ShortReference({ value }: { value: string | undefined }) {
  if (!value) return <>—</>;
  return (
    <span title={value} className="tabular-nums">
      {value.length > 10 ? `…${value.slice(-8)}` : value}
    </span>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="whitespace-nowrap">{children}</dd>
    </div>
  );
}

interface SettlementSummaryProps {
  requestId: string;
  amountCents: number;
  settlement: Settlement;
}

/**
 * #97 on the request's card: how it was settled (the option, when, and the
 * reference or installment) and its receipt or confirmation (#94). The
 * status is the card's pill, so it isn't repeated here.
 */
export function SettlementSummary({
  requestId,
  amountCents,
  settlement,
}: SettlementSummaryProps) {
  const isDeferred = settlement.method === "INSTALLMENT";

  return (
    <section
      aria-label="Settlement"
      className="flex flex-wrap items-end justify-between gap-4 border-t border-border px-5 py-4 text-sm"
    >
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <Fact label="Settlement option">
          {SETTLEMENT_OPTION_LABEL[settlement.method]}
        </Fact>
        {isDeferred ? (
          <>
            <Fact label="Installment">
              <ShortReference value={settlement.installmentReference} />
            </Fact>
            <Fact label="Due">{formatDate(settlement.dueDate)}</Fact>
            <Fact label="Confirmed on">{formatDate(settlement.settledAt)}</Fact>
          </>
        ) : (
          <>
            <Fact label="Paid on">{formatDate(settlement.settledAt)}</Fact>
            <Fact label="Reference">
              <ShortReference value={settlement.reference} />
            </Fact>
          </>
        )}
        {settlement.reversedAt && (
          <Fact label={isDeferred ? "Cancelled on" : "Refunded on"}>
            {formatDate(settlement.reversedAt)}
          </Fact>
        )}
      </dl>
      <SettlementDocumentButton
        size="sm"
        requestId={requestId}
        amountCents={settlement.amountCents ?? amountCents}
        settlementOption={settlement.method}
      />
    </section>
  );
}
