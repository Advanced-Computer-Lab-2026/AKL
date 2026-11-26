import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";

import { formatDate, STATUS_LABEL } from "../labels";
import type { SlotChangeRow } from "../types";
import { SlotDescription } from "./SlotDescription";

interface SlotChangeResponseProps {
  request: SlotChangeRow;
}

/** How a request that is no longer pending ended: who decided, the new group and the note. */
export function SlotChangeResponse({ request }: SlotChangeResponseProps) {
  const isWithdrawn = request.status === "WITHDRAWN";

  return (
    <SectionCard title="Decision">
      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
        <RecordField
          label={isWithdrawn ? "Withdrawn" : STATUS_LABEL[request.status]}
        >
          {isWithdrawn ? (
            <>
              The student withdrew this request on{" "}
              {formatDate(request.statusUpdatedAt)}.
            </>
          ) : (
            <>
              By{" "}
              <span className="font-semibold">{request.decidedBy ?? "—"}</span>
              {request.decidedAt && <> on {formatDate(request.decidedAt)}</>}
            </>
          )}
        </RecordField>
        {request.status === "APPROVED" && (
          <RecordField label="New slot">
            <SlotDescription slot={request.replacementSlot} />
          </RecordField>
        )}
        {!isWithdrawn && (
          <RecordField label="Response note">
            {request.responseNote || (
              <span className="font-normal text-muted-foreground/80">No note.</span>
            )}
          </RecordField>
        )}
      </dl>
    </SectionCard>
  );
}
