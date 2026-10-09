import { SectionCard } from "@/components/SectionCard";
import { WorkflowStatusBadge } from "@/components/WorkflowStatusBadge";

import type { AdvisingStudentDetails } from "../api";
import { formatEnumLabel, formatTerm } from "../labels";
import { AdvisingDetailField } from "./AdvisingDetailField";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";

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
      <dl className="grid sm:grid-cols-2 sm:gap-x-8">
        <AdvisingDetailField label="Advising reason">
          {student.advisingReason ? (
            formatEnumLabel(student.advisingReason)
          ) : (
            <span className="text-muted-foreground">Not specified</span>
          )}
        </AdvisingDetailField>
        <AdvisingDetailField label="Academic standing">
          {student.academicStanding ? (
            formatEnumLabel(student.academicStanding)
          ) : (
            <span className="text-muted-foreground">Not available</span>
          )}
        </AdvisingDetailField>
        <AdvisingDetailField label="Assigned advisor">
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
        </AdvisingDetailField>
        <AdvisingDetailField label="Schedule status">
          <WorkflowStatusBadge status={student.workflowStatus} />
        </AdvisingDetailField>
        <AdvisingDetailField label="Blocking step">
          <BlockingStep step={student.blockingStep} isMine={student.isMine} />
        </AdvisingDetailField>
        <AdvisingDetailField label="Last updated">
          <LastUpdated iso={student.lastUpdatedAt} />
        </AdvisingDetailField>
      </dl>
    </SectionCard>
  );
}
