import { useState } from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { apiRequest } from "@/lib/api";
import { useScheduleUpdates } from "@/lib/scheduleUpdates";
import { WeekGrid } from "./WeekGrid";
import { DAY_LABEL } from "../utils";
import type { SwapComparison, SwapSnapshot } from "../swapRequestTypes";

const loadComparison = (token: string, id: string) =>
  apiRequest<SwapComparison>(`/schedules/me/swap-requests/${id}/compare`, {
    token,
  });

/** Reuse the exact timetable renderer shown in My Schedule. */
export function SwapSchedule({
  title,
  schedule,
  fit = false,
}: {
  title: string;
  schedule: SwapSnapshot;
  fit?: boolean;
}) {
  return (
    <section
      aria-label={title}
      className={`min-w-0 rounded-xl border border-border bg-card ${fit ? "flex h-full min-h-0 flex-col p-2 sm:p-3" : "p-4"}`}
    >
      <h3
        className={`shrink-0 font-heading font-semibold ${fit ? "text-base sm:text-lg" : "text-xl"}`}
      >
        {title}
      </h3>
      <div
        className={`flex shrink-0 flex-wrap items-center gap-2 ${fit ? "mt-1 mb-2" : "mt-2 mb-4"}`}
      >
        <StatusPill>
          {" "}
          Tutorial {schedule.tutorialNumber ?? schedule.tutorial ?? "—"}
        </StatusPill>
        <span className="text-sm text-muted-foreground">
          Group {schedule.groupNumber ?? "—"}
        </span>
      </div>
      <WeekGrid schedule={schedule} fit={fit} />
      <p
        className={`shrink-0 text-muted-foreground ${fit ? "mt-2 text-xs" : "mt-4 text-sm"}`}
      >
        Days off:{" "}
        {schedule.daysOff.length
          ? schedule.daysOff.map((day) => DAY_LABEL[day]).join(", ")
          : "none"}
      </p>
    </section>
  );
}

export function SwapComparisonDialog({
  requestId,
  busy,
  onClose,
  onConfirm,
  onIgnore,
}: {
  requestId: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (version: string) => void;
  onIgnore?: () => void;
}) {
  const { state, reload } = useApiResource(loadComparison, requestId);
  const [stale, setStale] = useState(false);
  useScheduleUpdates(() => setStale(true));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title="Compare & Custom"
      extraWide
      fitViewport
      compact
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          {onIgnore && (
            <Button variant="destructive" disabled={busy} onClick={onIgnore}>
              Ignore
            </Button>
          )}
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="success"
            disabled={busy || stale || state.status !== "ready"}
            onClick={() => {
              if (state.status === "ready")
                onConfirm(state.data.comparisonVersion);
            }}
          >
            {busy ? "Confirming…" : "Confirm Swap"}
          </Button>
        </div>
      }
      subtitle="Exchange tutorials with an anonymous student. Review both schedules before confirming."
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {state.status === "loading" && (
          <IconLoader label="Loading both schedules" />
        )}
        {state.status === "error" && (
          <>
            <Alert>{state.message}</Alert>
            <Button variant="outline" onClick={reload}>
              Try again
            </Button>
          </>
        )}
        {state.status === "ready" && (
          <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] gap-2 md:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] md:grid-rows-1 md:gap-3">
            <SwapSchedule title="My Schedule" schedule={state.data.mine} fit />
            <div
              className="flex size-6 self-center justify-self-center items-center justify-center rounded-full bg-secondary text-2xl text-secondary-foreground md:size-8"
              role="img"
              aria-label="Exchange tutorial assignments"
            >
              ⇄
            </div>
            <SwapSchedule
              title="Switcher's Schedule"
              schedule={state.data.theirs}
              fit
            />
          </div>
        )}
        {stale && (
          <Alert variant="info">
            Swaps were updated. Cancel and compare again to review the latest
            schedules.
          </Alert>
        )}
      </div>
    </Dialog>
  );
}
