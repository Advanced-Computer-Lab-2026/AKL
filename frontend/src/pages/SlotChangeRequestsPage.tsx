import { PageHeader } from "@/components/PageHeader";
import { SlotChangeRequestsView } from "@/features/slot-changes";
import { useAuth } from "@/hooks/useAuth";
import { slotChangeRequestPath } from "@/lib/routes";

/**
 * Reqs 43-46: the Advisor's slot-change requests from their assigned advising
 * students, or all of them for the Coordinator. Search, filter and open one.
 */
export function SlotChangeRequestsPage() {
  const { user } = useAuth();
  if (user?.role !== "ADVISOR" && user?.role !== "COORDINATOR") return null;
  const role = user.role;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Slot Changes"
        description={
          role === "COORDINATOR"
            ? "Advising students' requests to move a lecture, tutorial or lab to another group."
            : "Requests from your assigned advising students to move a lecture, tutorial or lab to another group."
        }
      />
      <SlotChangeRequestsView
        isCoordinator={role === "COORDINATOR"}
        getDetailsHref={(requestId) => slotChangeRequestPath(role, requestId)}
      />
    </div>
  );
}
