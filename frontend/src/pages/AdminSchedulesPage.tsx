import { Outlet } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { RecordTabs } from "@/components/RecordTabs";
import { ADMIN_SCHEDULE_HISTORY_PATH } from "@/lib/routes";

const TABS = [
  { label: "Schedule History", to: ADMIN_SCHEDULE_HISTORY_PATH },
] as const;

export function AdminSchedulesPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Schedules" />
      <RecordTabs label="Schedules" tabs={TABS} />
      <Outlet />
    </div>
  );
}
