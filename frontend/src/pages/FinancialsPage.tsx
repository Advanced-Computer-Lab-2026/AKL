import { Outlet } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";
import { useAuth } from "@/hooks/useAuth";
import { MY_EXTRA_HOURS_PATH, MY_FINANCIALS_PATH } from "@/lib/routes";

const TABS = [
  { label: "Wallet", to: MY_FINANCIALS_PATH },
  { label: "Extra hours", to: MY_EXTRA_HOURS_PATH },
] as const;

/**
 * An advising student's money in one place: the wallet balance and history
 * (#89) and the extra-hours charges (#88), one tab each.
 */
export function FinancialsPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info">
        Financials are available to advising students.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Financials"
        description="Your wallet, and the extra credit hours your coordinator approved with what they cost."
      />
      <RecordTabs label="Financials" tabs={TABS} />
      <Outlet />
    </div>
  );
}
