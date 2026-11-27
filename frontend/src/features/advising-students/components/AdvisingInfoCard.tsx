import { Alert } from "@/components/Alert";
import { LastUpdated } from "@/components/LastUpdated";
import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { AdvisingStudentDetails } from "../api";
import { formatEnumLabel, formatTerm } from "../labels";
import { BlockingStep } from "./BlockingStep";
const ROW =
  "grid gap-x-6 gap-y-5 border-b border-border py-5 first:pt-0 last:border-0 last:pb-0 sm:grid-cols-3";

interface AdvisingInfoCardProps {
  student: AdvisingStudentDetails;
}

/** Why the student is advised, who advises them, and where this term's schedule stands. */
export function AdvisingInfoCard({ student }: AdvisingInfoCardProps) {
  const hasTerminationRisk =
    student.academicStanding === "PROBATION" &&
    (student.consecutiveProbationSemesters ?? 0) >= 2;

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
      <div className="flex flex-col gap-4">
        {hasTerminationRisk && (
          <Alert>
            Warning: This student has remained on academic probation for{" "}
            {student.consecutiveProbationSemesters} consecutive semesters and is
            at risk of academic termination in the following semester (warning
            email sent to {student.email}).
          </Alert>
        )}
        <div>
          <dl className={ROW}>
            <RecordField label="Advising reason">
              {student.advisingReason
                ? formatEnumLabel(student.advisingReason)
                : "Not specified"}
            </RecordField>
            <RecordField label="Academic standing">
              {student.academicStanding ? (
                <span
                  className={
                    student.academicStanding === "PROBATION"
                      ? "text-destructive"
                      : undefined
                  }
                >
                  {formatEnumLabel(student.academicStanding)}
                </span>
              ) : (
                "Not available"
              )}
            </RecordField>
            <RecordField label="Assigned advisor">
              {student.assignedAdvisor ? (
                <>
                  <span className="block">
                    {student.isMine ? "You" : student.assignedAdvisor.fullName}
                  </span>
                  {student.assignedAdvisor.email && (
                    <a
                      href={`mailto:${student.assignedAdvisor.email}`}
                      className="text-sm font-normal underline-offset-4 hover:underline"
                    >
                      {student.assignedAdvisor.email}
                    </a>
                  )}
                </>
              ) : (
                "Not assigned yet"
              )}
            </RecordField>
          </dl>
          <dl className={ROW}>
            <RecordField label="Schedule status">
              <WorkflowStatusBadge status={student.workflowStatus} />
            </RecordField>
            <RecordField label="Blocking step">
              <BlockingStep
                step={student.blockingStep}
                isMine={student.isMine}
              />
            </RecordField>
            <RecordField label="Last updated">
              <LastUpdated iso={student.lastUpdatedAt} />
            </RecordField>
          </dl>
        </div>
      </div>
    </SectionCard>
  );
}
