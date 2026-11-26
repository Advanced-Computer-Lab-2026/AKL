import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchAdvisingSummary } from "../api";
import { BachelorEligibilityCard } from "./BachelorEligibilityCard";
import { CreditAllowanceCard } from "./CreditAllowanceCard";

interface AdvisingSummarySidebarProps {
  /** The advising student's user id. */
  studentId: string;
}

/** The advising summary as two stacked cards, for a narrow column. */
export function AdvisingSummarySidebar({
  studentId,
}: AdvisingSummarySidebarProps) {
  const resource = useApiResource(fetchAdvisingSummary, studentId);

  return (
    <ResourceContent
      state={resource.state}
      onRetry={resource.reload}
      loadingLabel="Loading the credit hours and bachelor project"
    >
      {(summary) => (
        <>
          <CreditAllowanceCard hours={summary.creditHours} />
          <BachelorEligibilityCard project={summary.bachelorProject} />
        </>
      )}
    </ResourceContent>
  );
}
