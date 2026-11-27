import { PageHeader } from "@/components/PageHeader";
import { AssignedAdvisorCard } from "@/features/advisor-management";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";

export function StudentAdvisorPage() {
  const goBack = useBackNavigation(ROLE_HOME.STUDENT);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="My assigned advisor"
        description="View the advisor assigned to your academic profile."
        onBack={goBack}
        backLabel="Back"
      />

      <div className="flex flex-1 flex-col">
        <AssignedAdvisorCard />
      </div>
    </div>
  );
}
