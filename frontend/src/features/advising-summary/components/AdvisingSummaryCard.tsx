import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchAdvisingSummary } from "../api";
import { BachelorProjectSection } from "./BachelorProjectSection";
import { CreditHoursSection } from "./CreditHoursSection";

interface AdvisingSummaryCardProps {
  /** The advising student's user id. */
  studentId: string;
}

/**
 * Req 59: the credit-hour allowance and bachelor-project eligibility of an
 * advising student, both worked out by the system. Advisors, Coordinators and
 * Administrators see it; the advising reason and schedule status sit in the
 * cards beside it.
 */
export function AdvisingSummaryCard({ studentId }: AdvisingSummaryCardProps) {
  const resource = useApiResource(fetchAdvisingSummary, studentId);

  return (
    <SectionCard title="Credit hours and bachelor project">
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading the credit hours and bachelor project"
      >
        {(summary) => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <CreditHoursSection hours={summary.creditHours} />
            <BachelorProjectSection project={summary.bachelorProject} />
          </div>
        )}
      </ResourceContent>
    </SectionCard>
  );
}
