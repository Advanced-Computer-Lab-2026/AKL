import { useApiResource } from "@/hooks/useApiResource";

import { fetchNormalNeeds } from "../api";
import { DashboardView } from "./DashboardView";

export function NormalDashboard() {
  const { state, reload } = useApiResource(fetchNormalNeeds);

  return (
    <DashboardView
      needs={state}
      onRetryNeeds={reload}
      noScheduleMessage="Awaiting group assignment"
    />
  );
}
