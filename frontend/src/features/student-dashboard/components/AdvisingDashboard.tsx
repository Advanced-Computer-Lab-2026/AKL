import { useApiResource } from "@/hooks/useApiResource";
import type { StudentProfile } from "@/lib/auth-types";

import { fetchAdvisingNeeds } from "../api";
import { progressStep } from "../progressStep";
import { DashboardView } from "./DashboardView";
import { ScheduleProgressBar } from "./ScheduleProgressBar";

interface AdvisingDashboardProps {
  profile: StudentProfile;
}

export function AdvisingDashboard({ profile }: AdvisingDashboardProps) {
  const { state, reload } = useApiResource(fetchAdvisingNeeds);

  return (
    <DashboardView
      needs={state}
      onRetryNeeds={reload}
      noScheduleMessage="Your advisor is preparing your schedule"
      footer={
        state.status === "ready" && (
          <ScheduleProgressBar
            progress={progressStep(
              profile.scheduleStatus,
              state.data.preferencesDone,
            )}
          />
        )
      }
    />
  );
}
