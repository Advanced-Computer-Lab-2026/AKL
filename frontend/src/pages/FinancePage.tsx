import { Outlet } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";
import { useAuth } from "@/hooks/useAuth";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";

interface FinancePageProps {
  recordsPath: string;
  chargesRequestsPath: string;
}

export function FinancePage({
  recordsPath,
  chargesRequestsPath,
}: FinancePageProps) {
  const { user } = useAuth();
  const isCoordinator = user?.role === "COORDINATOR";
  const goBack = useBackNavigation(ROLE_HOME.COORDINATOR);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Finance"
        description="Financial records for extra-hours payments and deferred charges."
        onBack={isCoordinator ? goBack : undefined}
        backLabel="Back"
      />
      <RecordTabs
        label="Finance"
        tabs={[
          { label: "Extra-hours Financial Records", to: recordsPath },
          { label: "Charges & Requests", to: chargesRequestsPath },
        ]}
      />
      <Outlet />
    </div>
  );
}
