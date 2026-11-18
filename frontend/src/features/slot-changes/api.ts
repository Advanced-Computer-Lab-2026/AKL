import { apiRequest, apiRequestPage } from "@/lib/api";

import type {
  SlotChangeDecision,
  SlotChangeDetail,
  SlotChangeListMeta,
  SlotChangeRow,
} from "./types";

/** One page of slot-change requests; `query` is from `buildSlotChangeQuery`. */
export function fetchSlotChangeRequests(token: string, query: string) {
  return apiRequestPage<SlotChangeRow, SlotChangeListMeta>(
    `/slot-change-requests?${query}`,
    { token },
  );
}

/** One request; while pending it carries the comparison to decide from. */
export function fetchSlotChangeRequest(token: string, requestId: string) {
  return apiRequest<SlotChangeDetail>(
    `/slot-change-requests/${encodeURIComponent(requestId)}`,
    { token },
  );
}

export function decideSlotChangeRequest(
  token: string,
  requestId: string,
  decision: SlotChangeDecision,
) {
  return apiRequest<SlotChangeDetail>(
    `/slot-change-requests/${encodeURIComponent(requestId)}/decision`,
    { method: "POST", body: decision, token },
  );
}
