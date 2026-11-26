import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";
import { formatDateTime } from "@/lib/dateTime";

import type { DirectoryStudentProfile } from "../api";

interface SchedulingWorkflowSectionProps {
  profile: DirectoryStudentProfile;
}

/** Where this term's schedule stands and what it is waiting for. */
export function SchedulingWorkflowSection({
  profile,
}: SchedulingWorkflowSectionProps) {
  return (
    <SectionCard title="Scheduling workflow">
      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
        <RecordField label="Workflow status">
          <WorkflowStatusBadge status={profile.workflowStatus} />
        </RecordField>
        <RecordField label="Blocking step">
          {profile.blockingStep?.text ?? "None"}
        </RecordField>
        <RecordField label="Last updated">
          {profile.lastUpdatedAt
            ? formatDateTime(profile.lastUpdatedAt)
            : "Not updated"}
        </RecordField>
      </dl>
    </SectionCard>
  );
}
