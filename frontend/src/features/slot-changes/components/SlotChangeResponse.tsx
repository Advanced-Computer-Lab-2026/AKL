import { DetailTile } from "@/components/DetailTile";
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
      <dl className="grid gap-3 sm:grid-cols-2">
        <DetailTile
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
        </DetailTile>
        {request.status === "APPROVED" && (
          <DetailTile label="New slot">
            <SlotDescription slot={request.replacementSlot} />
          </DetailTile>
        )}
        {!isWithdrawn && (
          <DetailTile label="Response note">
            {request.responseNote ?? (
              <span className="text-muted-foreground">No note.</span>
            )}
          </DetailTile>
        )}
      </dl>
    </SectionCard>
  );
}
