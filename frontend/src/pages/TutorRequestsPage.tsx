import { PageHeader } from "@/components/PageHeader";
import { TutorRequestsView } from "@/features/peer-tutoring";

/** Coordinator: students ask to tutor a course they passed; each is approved or rejected with a reason. */
export function TutorRequestsPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Tutor Requests"
        description="Students ask to tutor a course they passed. Approve the ones you trust to teach it, or reject with a reason they can act on."
      />
      <TutorRequestsView />
    </div>
  );
}
