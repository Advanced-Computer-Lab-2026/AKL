import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { Spinner } from "@/components/Spinner";

import { useMySchedule } from "../hooks/useMySchedule";
import { TodayCard } from "./TodayCard";
import { WeekGrid } from "./WeekGrid";

/** "This week" calendar plus today's list, for the signed-in student. */
export function WeekScheduleCard() {
  const state = useMySchedule();

  if (state.status === "loading") {
    return (
      <SectionCard title="This week">
        <Spinner label="Loading schedule" />
      </SectionCard>
    );
  }
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  if (state.status === "empty") {
    return (
      <SectionCard title="This week">
        <p className="text-sm text-muted-foreground">
          No schedule has been assigned to you yet.
        </p>
      </SectionCard>
    );
  }

  const { schedule } = state;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <SectionCard
        title="This week"
        aside={
          schedule.groupNumber !== null && (
            <span className="text-sm text-muted-foreground">
              Group {schedule.groupNumber}
            </span>
          )
        }
      >
        <WeekGrid schedule={schedule} />
      </SectionCard>
      <TodayCard schedule={schedule} />
    </div>
  );
}
