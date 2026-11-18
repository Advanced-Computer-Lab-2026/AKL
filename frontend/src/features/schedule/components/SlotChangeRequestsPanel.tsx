import { useState } from "react";
import { Alert } from "@/components/Alert";
import { toast } from "sonner";
import { SelectField } from "@/components/SelectField";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { fetchScheduleOptions } from "../api";
import type {
  ScheduleView,
  SlotChangeRequestList,
  SlotType,
  TemplateEntry,
} from "../types";
import { SlotChangeRequestCard } from "./SlotChangeRequestCard";
import { WithdrawScheduleRequestButton } from "./WithdrawScheduleRequestButton";
import { SlotChangeDecisionForm } from "./SlotChangeDecisionForm";
const path = "/schedules/me/change-requests";
const fields: [keyof TemplateEntry, SlotType, string][] = [
  ["lectureSlot", "LECTURE", "Lecture"],
  ["lectureSlot2", "LECTURE", "Lecture 2"],
  ["tutorialSlot", "TUTORIAL", "Tutorial"],
  ["tutorialSlot2", "TUTORIAL", "Tutorial 2"],
  ["labSlot", "LAB", "Lab"],
  ["labSlot2", "LAB", "Lab 2"],
];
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
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(url: string, body?: unknown, successMessage?: string) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(url, { token, method: "POST", body });
      setPick("");
      setNote("");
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
  const choices = (schedule?.entries ?? []).flatMap((entry, i) =>
    fields.flatMap(([field, type, name]) =>
      entry[field]
        ? [
            {
              id: `${i}-${field}`,
              courseId: entry.course ?? schedule?.courses[i]?.course.id,
              componentType: type,
              currentSlotId: entry[field],
              label: `${schedule?.courses.find((c) => c.course.id === entry.course)?.course.code ?? schedule?.courses[i]?.course.code} · ${name}`,
            },
          ]
        : [],
    ),
  );
  return (
    <SectionCard
      title={studentId ? "Review slot-change requests" : "Slot change requests"}
      className="print:hidden"
      aside={
        <Button variant="outline" disabled={busy} onClick={reload}>
          Refresh requests
        </Button>
      }
    >
      {error && <Alert>{error}</Alert>}
      {!studentId && schedule && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Request a change to one assigned lecture, tutorial or lab. Your
            advisor or coordinator chooses any replacement.
            {data.advisingDeadline && (
              <>
                {" "}
                Deadline: {new Date(data.advisingDeadline).toLocaleString()}.
              </>
            )}
          </p>
          {data.canRequest &&
          schedule.workflowStatus === "READY_FOR_STUDENT_REVIEW" ? (
            <form
              className="mb-5 flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const selected = choices.find((c) => c.id === pick);
                if (selected)
                  void act(path, {
                    courseId: selected.courseId,
                    componentType: selected.componentType,
                    currentSlotId: selected.currentSlotId,
                    preferenceNote: note,
                  });
              }}
            >
              <SelectField
                id="change-current-slot"
                label="Assigned course and slot"
                required
                value={pick}
                onChange={(e) => setPick(e.target.value)}
              >
                <option value="">Choose an assigned slot</option>
                {choices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </SelectField>
              <label className="flex flex-col gap-1">
                Preference note (optional)
                <textarea
                  className="rounded-lg border p-2"
                  maxLength={2000}
                  placeholder="For example: prefer group 3 or Tuesday"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <Button
                type="submit"
                className="self-start"
                disabled={busy || !pick}
              >
                Request slot change
              </Button>
            </form>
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
        <p className="py-5 text-sm text-muted-foreground">
          You have no submitted slot-change requests yet.
        </p>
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
    </SectionCard>
  );
}
