import { Outlet } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";

interface FinancePageProps {
  recordsPath: string;
}

export function FinancePage({ recordsPath }: FinancePageProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Finance"
        description="Financial records for extra-hours payments and deferred charges."
      />
      <RecordTabs
        label="Finance"
        tabs={[{ label: "Extra-hours Financial Records", to: recordsPath }]}
      />
      <Outlet />
    </div>
  );
}
