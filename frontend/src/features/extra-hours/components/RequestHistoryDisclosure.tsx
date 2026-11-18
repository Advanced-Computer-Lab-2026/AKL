import { ChevronDown } from "lucide-react";

import type { ExtraHoursRequestRow } from "../types";
import { RequestHistory } from "./RequestHistory";

interface RequestHistoryDisclosureProps {
  request: ExtraHoursRequestRow;
}

/** #95 on the student's card: the history, folded away until opened. */
export function RequestHistoryDisclosure({
  request,
}: RequestHistoryDisclosureProps) {
  return (
    <details className="group border-t border-border px-5 py-4 text-sm">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-control font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        History ({request.history.length})
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="pt-3">
        <RequestHistory request={request} />
      </div>
    </details>
  );
}
