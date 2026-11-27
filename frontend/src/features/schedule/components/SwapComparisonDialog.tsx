import { Check, Circle, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { useScheduleUpdates } from "@/lib/scheduleUpdates";
import { WeekGrid } from "./WeekGrid";
import { DAY_LABEL } from "../utils";
import type {
  SwapComparison,
  SwapSnapshot,
  TutorialSwapRequest,
} from "../swapRequestTypes";

interface SwapCheck {
  key: string;
  label: string;
  passed: boolean;
  message?: string;
}

/** How long each check shows its spinner before its result appears. */
const REVEAL_MS = 450;

/** One line of the pre-completion checklist: waiting, checking, passed or failed. */
function CheckRow({
  label,
  state,
  message,
}: {
  label: string;
  state: "waiting" | "checking" | "passed" | "failed";
  message?: string;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
          state === "passed"
            ? "bg-passed text-passed-foreground"
            : state === "failed"
              ? "bg-destructive text-white"
              : "text-muted-foreground"
        }`}
      >
        {state === "passed" && <Check className="size-3.5" />}
        {state === "failed" && <X className="size-3.5" />}
        {state === "checking" && <Loader2 className="size-4 animate-spin" />}
        {state === "waiting" && <Circle className="size-3.5" />}
      </span>
      <span className="min-w-0">
        <span
          className={
            state === "waiting" ? "text-muted-foreground" : "font-medium"
          }
        >
          {label}
        </span>
        {state === "failed" && message && (
          <span className="block text-sm text-destructive">{message}</span>
        )}
      </span>
    </li>
  );
}

/** What the checklist shows while the server is still answering. */
const CHECK_PLACEHOLDERS = [
  "The swap deadline has not passed",
  "The request is still open",
  "Your group and tutorial are among the requester's desired options",
  "Both schedules are in the current term",
  "Both students' schedules are processed",
  "Both students have exactly the same registered subjects",
];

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

/** A past request's saved schedules: the one it offered, beside the one it was exchanged for, when it was. */
export function SwapHistoryDialog({
  request,
  onClose,
}: {
  request: TutorialSwapRequest;
  onClose: () => void;
}) {
  const { counterpart } = request;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Saved schedules"
      subtitle={
        counterpart
          ? "The schedule this request offered and the one it was exchanged for."
          : "The schedule this request offered."
      }
      extraWide
      fitViewport
      compact
    >
      <div
        className={`grid min-h-0 flex-1 gap-2 md:gap-3 ${
          counterpart
            ? "grid-rows-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] md:grid-rows-1"
            : "grid-rows-[minmax(0,1fr)]"
        }`}
      >
        <SwapSchedule
          title="Requested schedule"
          schedule={request.current}
          fit
        />
        {counterpart && (
          <>
            <div
              className="flex size-6 items-center justify-center self-center justify-self-center rounded-full bg-secondary text-2xl text-secondary-foreground md:size-8"
              role="img"
              aria-label="Exchanged with"
            >
              ⇄
            </div>
            <SwapSchedule
              title="Exchanged tutorial"
              schedule={counterpart}
              fit
            />
          </>
        )}
      </div>
    </Dialog>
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
  const { token } = useAuth();
  const { state, reload } = useApiResource(loadComparison, requestId);
  const [stale, setStale] = useState(false);
  useScheduleUpdates(() => setStale(true));
  // The checks made just before the swap completes, shown one by one.
  const [checks, setChecks] = useState<SwapCheck[] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [checkError, setCheckError] = useState<string | null>(null);
  const isChecking = checks !== null || checkError !== null;
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => {
      for (const timer of timers.current) window.clearTimeout(timer);
    },
    [],
  );
  const failed = checks?.find((item) => !item.passed);

  const startChecks = async (version: string) => {
    if (!token) return;
    setChecks([]);
    setRevealed(0);
    setCheckError(null);
    let result: { passed: boolean; checks: SwapCheck[] };
    try {
      result = await apiRequest(
        `/schedules/me/swap-requests/${requestId}/verify`,
        {
          token,
          method: "POST",
        },
      );
    } catch (error: unknown) {
      setChecks(null);
      setCheckError(
        error instanceof Error ? error.message : "Couldn't check the swap.",
      );
      return;
    }
    setChecks(result.checks);
    // Each result appears after a short spinner; the swap goes ahead only when every check passed.
    result.checks.forEach((item, index) => {
      timers.current.push(
        window.setTimeout(
          () => {
            setRevealed(index + 1);
            if (!item.passed) return;
            if (index === result.checks.length - 1)
              timers.current.push(
                window.setTimeout(() => onConfirm(version), REVEAL_MS),
              );
          },
          REVEAL_MS * (index + 1),
        ),
      );
    });
    // Stop revealing after the first failure.
    const firstFailure = result.checks.findIndex((item) => !item.passed);
    if (firstFailure >= 0) {
      for (const timer of timers.current.splice(firstFailure + 1)) {
        window.clearTimeout(timer);
      }
    }
  };

  const backToSchedules = () => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
    setChecks(null);
    setCheckError(null);
    setRevealed(0);
    reload();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title="Compare"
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
          {isChecking && (failed || checkError) ? (
            <Button variant="outline" onClick={backToSchedules}>
              Back to the schedules
            </Button>
          ) : (
            <Button
              variant="approve"
              disabled={busy || stale || isChecking || state.status !== "ready"}
              onClick={() => {
                if (state.status === "ready")
                  void startChecks(state.data.comparisonVersion);
              }}
            >
              {busy ? "Confirming…" : isChecking ? "Checking…" : "Confirm Swap"}
            </Button>
          )}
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
        {state.status === "ready" && isChecking && (
          <section
            aria-label="Checks before the swap"
            aria-live="polite"
            className="m-auto w-full max-w-xl rounded-xl border border-border bg-card p-5"
          >
            <h3 className="font-heading text-lg font-semibold">
              Checking the swap
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Everything is checked again just before the schedules are
              exchanged, so only the first valid completion succeeds.
            </p>
            {checkError && (
              <div className="mt-4">
                <Alert>{checkError}</Alert>
              </div>
            )}
            <ul className="mt-4 space-y-3">
              {(checks && checks.length > 0
                ? checks
                : Array.from({ length: 6 }, () => null)
              ).map((item, index) => {
                const failedIndex = checks?.findIndex((c) => !c.passed) ?? -1;
                const itemState =
                  item === null ||
                  index > revealed ||
                  (failedIndex >= 0 && index > failedIndex)
                    ? "waiting"
                    : index === revealed
                      ? "checking"
                      : item.passed
                        ? "passed"
                        : "failed";
                return (
                  <CheckRow
                    key={item?.key ?? index}
                    label={item?.label ?? CHECK_PLACEHOLDERS[index]}
                    state={
                      item === null && index === 0 ? "checking" : itemState
                    }
                    message={item?.message}
                  />
                );
              })}
              {checks &&
                checks.length > 0 &&
                revealed === checks.length &&
                !failed && (
                  <CheckRow
                    label="Exchanging both schedules"
                    state="checking"
                  />
                )}
            </ul>
          </section>
        )}
        {state.status === "ready" && !isChecking && (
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
