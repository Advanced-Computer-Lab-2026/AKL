import { SectionCard } from "@/components/SectionCard";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";
import { formatDateTime } from "@/lib/dateTime";

import type { DirectoryStudentProfile } from "../api";
import { ProfileField } from "./ProfileField";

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
        <ProfileField label="Workflow status">
          <WorkflowStatusBadge status={profile.workflowStatus} />
        </ProfileField>
        <ProfileField label="Blocking step">
          {profile.blockingStep?.text ?? "None"}
        </ProfileField>
        <ProfileField label="Last updated">
          {profile.lastUpdatedAt
            ? formatDateTime(profile.lastUpdatedAt)
            : "Not updated"}
        </ProfileField>
      </dl>
    </SectionCard>
  );
}
