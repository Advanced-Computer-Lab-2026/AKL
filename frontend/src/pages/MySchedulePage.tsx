import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  ScheduleExportActions,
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
    ? [scheduleGroupLabel(schedule), formatStatus(schedule.workflowStatus)]
        .filter(Boolean)
        .join(" · ")
    : state.status === "empty"
      ? "No schedule has been assigned to you yet."
      : "Your weekly timetable.";

  return (
    <div className="flex flex-col gap-6 print:gap-3">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-semibold">My Schedule</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
          {schedule && (
            <p className="hidden text-sm text-muted-foreground print:block">
              {schedule.student.fullName} · Printed{" "}
              {new Date().toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          )}
        </div>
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
        <SectionCard title="No schedule yet">
          <p className="text-base text-muted-foreground">
            No schedule has been assigned to you yet. It will appear here as
            soon as one is.
          </p>
        </SectionCard>
      )}

      {/* On wide screens the slot-change requests sit beside the timetable. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] print:block">
        {schedule && (
          <div className="min-w-0">
            <WeekScheduleCard schedule={schedule} />
          </div>
        )}
        {user?.studentProfile?.studentType === "ADVISING" && (
          <div className="min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto">
            <SlotChangeRequestsPanel
              schedule={schedule ?? undefined}
              onChanged={reload}
            />
          </div>
        )}
      </div>
    </div>
  );
}
