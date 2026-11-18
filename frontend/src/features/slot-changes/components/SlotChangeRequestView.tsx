import * as React from "react";

import type { SlotChangeDetail } from "../types";
import { SlotChangeDecisionForm } from "./SlotChangeDecisionForm";
import { SlotChangeRequestSummary } from "./SlotChangeRequestSummary";
import { SlotChangeResponse } from "./SlotChangeResponse";
import { SlotComparison } from "./SlotComparison";

interface SlotChangeRequestViewProps {
  request: SlotChangeDetail;
  /** Reloads the request after a decision (or a failed one). */
  onChanged: () => void;
}

/**
 * Reqs 46–48: one request. A pending one shows the comparison and the decision
 * form; a decided one shows how it ended. Give it a `key` of the request's id
 * so a reload starts without a chosen group.
 */
export function SlotChangeRequestView({
  request,
  onChanged,
}: SlotChangeRequestViewProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const { comparison } = request;
  // Derived, so a group that stopped being available can't stay chosen.
  const selected =
    comparison?.alternatives.find(
      (alternative) =>
        alternative.id === selectedId && alternative.isSelectable,
    ) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <SlotChangeRequestSummary request={request} />
      {comparison && (
        <SlotComparison
          comparison={comparison}
          selectedId={selected?.id ?? null}
          onSelect={setSelectedId}
        />
      )}
      {request.canDecide ? (
        <SlotChangeDecisionForm
          request={request}
          selected={selected}
          onChanged={onChanged}
        />
      ) : (
        <SlotChangeResponse request={request} />
      )}
    </div>
  );
}
