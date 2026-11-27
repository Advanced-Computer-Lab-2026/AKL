import { Inbox } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { toast } from "sonner";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { fetchScheduleOptions } from "../api";
import type { ScheduleView, SlotChangeRequestList } from "../types";
import { SlotChangeRequestCard } from "./SlotChangeRequestCard";
import { SlotChangeRequestForm } from "./SlotChangeRequestForm";
import { WithdrawScheduleRequestButton } from "./WithdrawScheduleRequestButton";
import { SlotChangeDecisionForm } from "./SlotChangeDecisionForm";
import { formatDateTime } from "@/lib/dateTime";
const path = "/schedules/me/change-requests";
async function load(token: string, studentId?: string) {
  const data = await apiRequest<SlotChangeRequestList>(
    studentId ? `/students/${studentId}/schedule/change-requests` : path,
    { token },
  );
  const options = studentId ? await fetchScheduleOptions(token) : [];
  return { ...data, options };
}
export function SlotChangeRequestsPanel({
  schedule,
  onChanged,
  studentId,
}: {
  schedule?: ScheduleView;
  onChanged: () => void;
  studentId?: string;
}) {
  const { token } = useAuth();
  const { state, reload } = useApiResource(load, studentId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(url: string, body?: unknown, successMessage?: string) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(url, { token, method: "POST", body });
      if (successMessage) toast.success(successMessage);
      reload();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the request.");
    } finally {
      setBusy(false);
    }
  }
  if (state.status === "loading")
    return (
      <SectionCard title="Slot change requests">
        <IconLoader label="Loading slot-change requests" size="sm" />
      </SectionCard>
    );
  if (state.status === "error")
    return (
      <SectionCard title="Slot change requests">
        <Alert>{state.message}</Alert>
        <p role="alert" className="text-sm text-muted-foreground">
          {state.message}
        </p>
        <Button className="mt-3 self-start" variant="outline" onClick={reload}>
          Try again
        </Button>
      </SectionCard>
    );
  const data = state.data;
  const pending = data.requests.filter(
    (request) => request.status === "PENDING",
  );
  const previous = data.requests.filter(
    (request) => request.status !== "PENDING",
  );
  const refreshButton = (
    <RefreshButton label="Refresh requests" disabled={busy} onClick={reload} />
  );
  // Students can collapse the whole section; staff keep the review card open.
  // A plain function (not a component), so the form keeps its state across renders.
  const frame = (children: ReactNode) =>
    studentId ? (
      <SectionCard
        title="Review slot-change requests"
        className="print:hidden"
        aside={refreshButton}
      >
        {children}
      </SectionCard>
    ) : (
      <details
        open
        className="group rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6 print:hidden"
      >
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <h2 className="flex items-center gap-2 font-heading text-xl font-semibold">
            <span
              aria-hidden
              className="inline-block transition-transform group-open:rotate-90"
            >
              ▸
            </span>
            Slot change requests
            {pending.length > 0 && (
              <span className="text-sm font-normal text-muted-foreground">
                ({pending.length} pending)
              </span>
            )}
          </h2>
        </summary>
        <div className="mt-4 flex flex-col">
          <div className="mb-4 self-end">{refreshButton}</div>
          {children}
        </div>
      </details>
    );
  return frame(
    <>
      {error && <Alert>{error}</Alert>}
      {!studentId && schedule && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Request changes to one or more assigned lectures, tutorials or labs,
            and pick the slot you'd like instead. Your advisor or coordinator
            makes the final choice.
            {data.advisingDeadline && (
              <> Deadline: {formatDateTime(data.advisingDeadline)}.</>
            )}
          </p>
          {data.canRequest ? (
            <SlotChangeRequestForm
              schedule={schedule}
              requests={data.requests}
              slotOptions={data.slotOptions ?? []}
              onSubmitted={() => {
                reload();
                onChanged();
              }}
            />
          ) : (
            <p className="mb-4">
              Requests are available while your schedule is Ready for Student
              Review and before the advising deadline.
            </p>
          )}
        </>
      )}
      <p className="mb-4 text-sm text-muted-foreground">
        {studentId
          ? pending.length
            ? `${pending.length} ${pending.length === 1 ? "request needs" : "requests need"} your decision. Review the current slot and the student's note, then choose what happens next.`
            : "No requests need your decision. Previous decisions are saved below."
          : "Submitted slot-change requests, their latest status, and staff responses."}
      </p>
      {!studentId && !data.requests.length && (
        <ListEmptyState
          icon={Inbox}
          message="You have no submitted slot-change requests yet."
          className="m-0"
        />
      )}
      <div className="flex flex-col gap-4">
        {(studentId ? pending : data.requests).map((r) => (
          <SlotChangeRequestCard key={r._id} request={r}>
            {r.status === "PENDING" &&
              (studentId ? (
                <SlotChangeDecisionForm
                  request={r}
                  options={data.options}
                  schedule={schedule}
                  busy={busy}
                  decide={(body) =>
                    void act(
                      `/schedule-change-requests/${r._id}/decision`,
                      body,
                      "Decision saved. The student can see your response in My Schedule.",
                    )
                  }
                />
              ) : (
                <WithdrawScheduleRequestButton
                  kind="slot-change"
                  requestId={r._id}
                  disabled={busy}
                  onWithdrawn={() => {
                    reload();
                    onChanged();
                  }}
                />
              ))}
          </SlotChangeRequestCard>
        ))}
      </div>
      {studentId && previous.length > 0 && (
        <details className="mt-5 border-t border-border pt-4">
          <summary className="cursor-pointer font-semibold">
            Previous decisions ({previous.length})
          </summary>
          <div className="mt-4 flex flex-col gap-4">
            {previous.map((request) => (
              <SlotChangeRequestCard key={request._id} request={request} />
            ))}
          </div>
        </details>
      )}
    </>,
  );
}
