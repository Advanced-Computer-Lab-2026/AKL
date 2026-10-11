import { DetailTile } from "@/components/DetailTile";
import { LastUpdated } from "@/components/LastUpdated";
import { SectionCard } from "@/components/SectionCard";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { AdvisingStudentDetails } from "../api";
import { formatEnumLabel, formatTerm } from "../labels";
import { BlockingStep } from "./BlockingStep";
interface AdvisingInfoCardProps {
  student: AdvisingStudentDetails;
}

/** Why the student is advised, who advises them, and where this term's schedule stands. */
export function AdvisingInfoCard({ student }: AdvisingInfoCardProps) {
  return (
    <SectionCard
      title="Advising"
      aside={
        student.term ? (
          <span className="text-sm text-muted-foreground">
            {formatTerm(student.term)}
          </span>
        ) : undefined
      }
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DetailTile label="Advising reason">
          {student.advisingReason ? (
            formatEnumLabel(student.advisingReason)
          ) : (
            <span className="text-muted-foreground">Not specified</span>
          )}
        </DetailTile>
        <DetailTile label="Academic standing">
          {student.academicStanding ? (
            formatEnumLabel(student.academicStanding)
          ) : (
            <span className="text-muted-foreground">Not available</span>
          )}
        </DetailTile>
        <DetailTile label="Assigned advisor">
          {student.assignedAdvisor ? (
            <>
              <span className="block font-semibold">
                {student.isMine ? "You" : student.assignedAdvisor.fullName}
              </span>
              {student.assignedAdvisor.email && (
                <a
                  href={`mailto:${student.assignedAdvisor.email}`}
                  className="text-sm underline-offset-4 hover:underline"
                >
                  {student.assignedAdvisor.email}
                </a>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">Not assigned yet</span>
          )}
        </DetailTile>
        <DetailTile label="Schedule status">
          <WorkflowStatusBadge status={student.workflowStatus} />
        </DetailTile>
        <DetailTile label="Blocking step">
          <BlockingStep step={student.blockingStep} isMine={student.isMine} />
        </DetailTile>
        <DetailTile label="Last updated">
          <LastUpdated iso={student.lastUpdatedAt} />
        </DetailTile>
      </dl>
    </SectionCard>
  );
}
