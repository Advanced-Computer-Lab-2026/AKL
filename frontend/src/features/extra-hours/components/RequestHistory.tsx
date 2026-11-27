import { History } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { DiamondMark } from "@/components/DiamondMark";

import { HISTORY_ACTION_LABEL } from "../labels";
import type { ExtraHoursRequestRow, HistoryEntry } from "../types";
import { formatDateTime } from "@/lib/dateTime";

/** A readable name for an entry, e.g. "Paid from the wallet". */
function entryLabel(entry: HistoryEntry, request: ExtraHoursRequestRow) {
  if (entry.action === "PAID") {
    return request.settlementOption === "GATEWAY"
      ? "Paid by card"
      : "Paid from the wallet";
  }
  return HISTORY_ACTION_LABEL[entry.action] ?? entry.action;
}

interface RequestHistoryProps {
  request: ExtraHoursRequestRow;
}

/**
 * #95: a request's status and decision history, oldest first: submission,
 * the coordinator's decision, and every payment, deferral, failure,
 * cancellation or refund, with who did it and any note.
 */
export function RequestHistory({ request }: RequestHistoryProps) {
  // History stores user ids; the request already carries these people's names.
  const names = new Map<string, string>();
  for (const person of [
    request.student,
    request.requestedBy,
    request.decisionBy,
  ]) {
    if (person) names.set(person._id, person.fullName);
  }

  if (request.history.length === 0) {
    return (
      <ListEmptyState
        size="compact"
        icon={History}
        message="No history yet."
        className="m-0"
      />
    );
  }

  return (
    <ol className="flex flex-col gap-2 sm:gap-3">
      {request.history.map((entry) => {
        const by = entry.actor ? names.get(entry.actor) : undefined;
        return (
          <li key={`${entry.action}-${entry.at}`} className="flex gap-2">
            <DiamondMark className="mt-1 size-3" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-semibold">{entryLabel(entry, request)}</p>
              <p className="text-xs text-muted-foreground">
                <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                {by && ` · ${by}`}
              </p>
              {entry.note && (
                <p className="whitespace-pre-line break-words text-muted-foreground">
                  {entry.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
