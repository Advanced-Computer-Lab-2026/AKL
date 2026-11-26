import { useLocation, useParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import {
  fetchSlotChangeRequest,
  SlotChangeRequestView,
} from "@/features/slot-changes";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { slotChangesPath } from "@/lib/routes";

/**
 * Reqs 46-48: one slot-change request: what the student asked for, the
 * comparison with the other groups, and the decision.
 */
export function SlotChangeRequestPage() {
  const { requestId = "" } = useParams();
  const { user } = useAuth();
  // The student's name and the list's search and filters, from the list the request was opened in.
  const from = useLocation().state as {
    title?: string;
    listQuery?: string;
  } | null;
  const resource = useApiResource(fetchSlotChangeRequest, requestId);
  const request =
    resource.state.status === "ready" ? resource.state.data : null;
  const role = user?.role === "COORDINATOR" ? "COORDINATOR" : "ADVISOR";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        backHref={`${slotChangesPath(role)}${from?.listQuery ?? ""}`}
        backLabel="Back to slot changes"
        title={
          request?.student?.fullName ?? from?.title ?? "Slot-change request"
        }
        description={
          request
            ? `${request.course?.code ?? "Course"} ${request.slotType.toLowerCase()} slot change`
            : undefined
        }
      />
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading the request"
      >
        {(data) => (
          <SlotChangeRequestView
            key={`${data.id}-${data.status}-${data.statusUpdatedAt}`}
            request={data}
            onChanged={resource.reload}
          />
        )}
      </ResourceContent>
    </div>
  );
}
