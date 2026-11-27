import { Outlet } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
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
 * (#89), and the extra-hours charges with their payments and deferred
 * charges (#88, #97), one tab each.
 */
export function FinancialsPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader title="Financials" />
      {user?.studentProfile?.studentType !== "ADVISING" ? (
        <ListPanel title="Financials" isTitleVisible={false} className="flex-1">
          <ListEmptyState
            size="page"
            message="Financials are available to advising students."
          />
        </ListPanel>
      ) : (
        <>
          <RecordTabs label="Financials" tabs={TABS} />
          <Outlet />
        </>
      )}
    </div>
  );
}
