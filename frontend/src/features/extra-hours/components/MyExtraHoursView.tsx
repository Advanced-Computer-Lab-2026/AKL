import { RefreshCw, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMyExtraHours } from "../api";
import { ApprovedRequestCard } from "./ApprovedRequestCard";

/**
 * #88, #97: the signed-in advising student's extra-hours requests, newest
 * first, each with its cost and, once settled, its payment or deferred charge.
 */
export function MyExtraHoursView() {
  const { state, reload } = useApiResource(fetchMyExtraHours);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading your extra hours"
    >
      {(records) =>
        records.length === 0 ? (
          <ListPanel
            title="Extra hours"
            isTitleVisible={false}
            className="flex-1"
          >
            <ListEmptyState
              size="page"
              icon={Clock}
              message="You have no extra-hours requests yet."
            />
          </ListPanel>
        ) : (
          <div className="flex flex-col gap-4">
            <Button
              variant="outline"
              size="sm"
              className="self-end"
              onClick={reload}
            >
              <RefreshCw aria-hidden="true" />
              Refresh
            </Button>
            {records.map(({ request, settlement, attempts }) => (
              <ApprovedRequestCard
                key={request._id}
                request={request}
                settlement={settlement}
                attempts={attempts}
                onSettled={reload}
              />
            ))}
          </div>
        )
      }
    </ResourceContent>
  );
}
