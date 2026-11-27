import { CalendarOff } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  ScheduleExportActions,
  bachelorProjectLabel,
  scheduleGroupLabel,
  useMySchedule,
  WeekScheduleCard,
  SlotChangeRequestsPanel,
} from "@/features/schedule";
import { useAuth } from "@/hooks/useAuth";

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const REASONS = {
  loading: "Your schedule is still loading.",
  empty:
    "You don't have a schedule yet, so there's nothing to synchronize, download, or print.",
  error:
    "Your schedule couldn't be loaded, so there's nothing to synchronize, download, or print.",
} as const;

/** The signed-in student's weekly schedule, with Calendar Sync (OAuth 2.0), Download (PDF), and Print. */
export function MySchedulePage() {
  const { user } = useAuth();
  const { state, reload } = useMySchedule();
  const schedule = state.status === "ready" ? state.schedule : null;
  const disabledReason =
    state.status === "ready" ? null : REASONS[state.status];

  const subtitle = schedule
    ? [
        scheduleGroupLabel(schedule),
        formatStatus(schedule.workflowStatus),
        bachelorProjectLabel(schedule),
      ]
        .filter(Boolean)
        .join(" · ")
    : state.status === "empty"
      ? "No schedule has been assigned to you yet."
      : "Your weekly timetable.";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 print:gap-1.5">
      <header className="flex flex-wrap items-start justify-between gap-4 print:items-baseline print:gap-2">
        <div className="print:flex print:flex-wrap print:items-baseline print:gap-x-2.5 print:gap-y-0">
          <h2 className="font-heading text-2xl font-semibold print:text-sm print:leading-tight">
            My Schedule
          </h2>
          <p className="text-sm text-muted-foreground print:text-xs print:leading-tight">
            {subtitle}
          </p>
        </div>
        {schedule && (
          <p className="hidden text-xs leading-tight text-muted-foreground print:block">
            {schedule.student.fullName} · Printed{" "}
            {new Date().toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        )}
        <ScheduleExportActions
          schedule={schedule}
          disabledReason={disabledReason}
        />
      </header>

      {schedule?.canRequestSlotChange && (
        <Alert variant="info" className="print:hidden">
          Your advisor has prepared this schedule for your review. It is
          read-only. If a slot doesn't work for you, ask your advisor to change
          it before the schedule is processed.
        </Alert>
      )}

      {state.status === "loading" && (
        <SectionCard title="This week">
          <IconLoader label="Loading schedule" />
        </SectionCard>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "empty" && (
        <ListEmptyState
          size="page"
          icon={CalendarOff}
          title="No schedule yet"
          message="No schedule has been assigned to you yet. It will appear here as soon as one is."
          className="m-0 rounded-2xl border border-border bg-card"
        />
      )}

      {schedule && <WeekScheduleCard schedule={schedule} />}
      {user?.studentProfile?.studentType === "ADVISING" && (
        <div className="print:hidden">
          <SlotChangeRequestsPanel
            schedule={schedule ?? undefined}
            onChanged={reload}
          />
        </div>
      )}
    </div>
  );
}
