import { useState } from "react";
import { Alert } from "@/components/Alert";
import { SelectField } from "@/components/SelectField";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { fetchScheduleOptions } from "../api";
import type {
  OfferingOption,
  ScheduleView,
  SlotType,
  TemplateEntry,
} from "../types";
interface Slot {
  _id: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  groupNumber: number;
}
interface Change {
  _id: string;
  course: { code: string; name: string };
  offering: string;
  componentType: SlotType;
  currentSlot: Slot | null;
  replacementSlot?: Slot | null;
  preferenceNote: string;
  status: string;
  response?: string;
}
interface ChangeList {
  canRequest: boolean;
  advisingDeadline: string;
  requests: Change[];
}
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
  const data = await apiRequest<ChangeList>(
    studentId ? `/students/${studentId}/schedule/change-requests` : path,
    { token },
  );
  const options = studentId ? await fetchScheduleOptions(token) : [];
  return { ...data, options };
}
function slotLabel(slot: Slot) {
  return `Group ${slot.groupNumber} · ${slot.day} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
}
function DecisionForm({
  request,
  options,
  busy,
  decide,
}: {
  request: Change;
  options: OfferingOption[];
  busy: boolean;
  decide: (body: unknown) => void;
}) {
  const [replacement, setReplacement] = useState("");
  const [response, setResponse] = useState("");
  const slots =
    options
      .find((o) => o.offering === request.offering)
      ?.slots.filter(
        (s) =>
          s.type === request.componentType && s.id !== request.currentSlot?._id,
      ) ?? [];
  return (
    <div className="mt-3 flex flex-col gap-3">
      <SelectField
        id={`replacement-${request._id}`}
        label="Approved replacement slot"
        value={replacement}
        onChange={(e) => setReplacement(e.target.value)}
      >
        <option value="">Select replacement</option>
        {slots.map((s) => (
          <option value={s.id} key={s.id}>
            Group {s.groupNumber} · {s.day} {s.startTime}–{s.endTime} · {s.room}
          </option>
        ))}
      </SelectField>
      <label className="flex flex-col gap-1">
        Advisor or Coordinator response
        <textarea
          maxLength={2000}
          className="rounded-lg border p-2"
          value={response}
          onChange={(e) => setResponse(e.target.value)}
        />
      </label>
      <div className="flex gap-3">
        <Button
          disabled={busy || !replacement}
          onClick={() =>
            decide({
              status: "APPROVED",
              replacementSlotId: replacement,
              response,
            })
          }
        >
          Approve replacement
        </Button>
        <Button
          disabled={busy}
          variant="outline"
          onClick={() => decide({ status: "REJECTED", response })}
        >
          Reject request
        </Button>
      </div>
    </div>
  );
}
export function SlotChangeRequestsPanel({
  schedule,
  onChanged,
  studentId,
}: {
  schedule: ScheduleView;
  onChanged: () => void;
  studentId?: string;
}) {
  const { token } = useAuth();
  const { state, reload } = useApiResource(load, studentId);
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(url: string, body?: unknown) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(url, { token, method: "POST", body });
      setPick("");
      setNote("");
      reload();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the request.");
    } finally {
      setBusy(false);
    }
  }
  if (state.status === "loading")
    return <p role="status">Loading slot change requests…</p>;
  if (state.status === "error")
    return (
      <Alert>
        {state.message}
        <Button onClick={reload}>Try again</Button>
      </Alert>
    );
  const data = state.data;
  const choices = schedule.entries.flatMap((entry, i) =>
    fields.flatMap(([field, type, name]) =>
      entry[field]
        ? [
            {
              id: `${i}-${field}`,
              courseId: entry.course ?? schedule.courses[i]?.course.id,
              componentType: type,
              currentSlotId: entry[field],
              label: `${schedule.courses.find((c) => c.course.id === entry.course)?.course.code ?? schedule.courses[i]?.course.code} · ${name}`,
            },
          ]
        : [],
    ),
  );
  return (
    <SectionCard title="Slot change requests">
      {error && <Alert>{error}</Alert>}
      {!studentId && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Request a change to one assigned lecture, tutorial or lab. Your
            advisor or coordinator chooses any replacement. Deadline:{" "}
            {new Date(data.advisingDeadline).toLocaleString()}.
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
      {!data.requests.length && <p>No slot change requests.</p>}
      {data.requests.map((r) => (
        <article key={r._id} className="border-t py-4">
          <h3 className="font-semibold">
            {r.course?.code} · {r.componentType} ·{" "}
            {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
          </h3>
          <p>
            Current slot:{" "}
            {r.currentSlot ? slotLabel(r.currentSlot) : "Unavailable"}
          </p>
          {r.preferenceNote && <p>Preference: {r.preferenceNote}</p>}
          {r.response && <p>Response: {r.response}</p>}
          {r.replacementSlot && (
            <p>Approved replacement: {slotLabel(r.replacementSlot)}</p>
          )}
          {r.status === "PENDING" &&
            (studentId ? (
              <DecisionForm
                request={r}
                options={data.options}
                busy={busy}
                decide={(body) =>
                  void act(`/schedule-change-requests/${r._id}/decision`, body)
                }
              />
            ) : (
              <Button
                className="mt-3"
                variant="outline"
                disabled={busy}
                onClick={() => void act(`${path}/${r._id}/withdraw`)}
              >
                Withdraw request
              </Button>
            ))}
        </article>
      ))}
    </SectionCard>
  );
}
