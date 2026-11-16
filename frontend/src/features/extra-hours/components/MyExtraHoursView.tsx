import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchExtraHoursRequests } from "../api";
import { ApprovedRequestCard } from "./ApprovedRequestCard";

/** A student has few requests; the server caps a page at 100. */
const APPROVED_QUERY = "decision=APPROVED&page=1&limit=100";

/** #88: the signed-in advising student's approved extra-hours requests, newest first. */
export function MyExtraHoursView() {
  const { state, reload } = useApiResource(
    fetchExtraHoursRequests,
    APPROVED_QUERY,
  );

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading your extra hours"
    >
      {({ items: requests }) =>
        requests.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card">
            <ListEmptyState message="You have no approved extra-hours requests." />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {requests.map((request) => (
              <ApprovedRequestCard
                key={request._id}
                request={request}
                onSettled={reload}
              />
            ))}
          </div>
        )
      }
    </ResourceContent>
  );
}
