import { useState } from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

import type {
  ScheduleView,
  SlotChangeRequest,
  SlotChangeRequestList,
  SlotType,
  TemplateEntry,
} from "../types";
import { DAY_LABEL } from "../utils";
import { formatClockRange } from "@/lib/dateTime";

const PATH = "/schedules/me/change-requests";
const FIELDS: [keyof TemplateEntry, SlotType, string][] = [
  ["lectureSlot", "LECTURE", "Lecture"],
  ["lectureSlot2", "LECTURE", "Lecture 2"],
  ["tutorialSlot", "TUTORIAL", "Tutorial"],
  ["tutorialSlot2", "TUTORIAL", "Tutorial 2"],
  ["labSlot", "LAB", "Lab"],
  ["labSlot2", "LAB", "Lab 2"],
];

interface SlotChangeRequestFormProps {
  schedule: ScheduleView;
  requests: SlotChangeRequest[];
  slotOptions: NonNullable<SlotChangeRequestList["slotOptions"]>;
  onSubmitted: () => void;
}

/**
 * A "Request slot change" button that opens a form for one request. Students
 * can file several requests by opening it again; slots that already have a
 * pending request are left out.
 */
export function SlotChangeRequestForm({
  schedule,
  requests,
  slotOptions,
  onSubmitted,
}: SlotChangeRequestFormProps) {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pendingSlots = new Set(
    requests
      .filter((r) => r.status === "PENDING")
      .map((r) => r.currentSlot?._id)
      .filter(Boolean),
  );
  const choices = schedule.entries.flatMap((entry, i) =>
    FIELDS.flatMap(([field, type, name]) => {
      const slotId = entry[field];
      if (!slotId || pendingSlots.has(slotId)) return [];
      const course =
        schedule.courses.find((c) => c.course.id === entry.course)?.course ??
        schedule.courses[i]?.course;
      return [
        {
          id: `${i}-${field}`,
          courseId: entry.course ?? course?.id,
          offering: entry.offering,
          componentType: type,
          currentSlotId: slotId,
          label: `${course?.code ?? "Course"} · ${name}`,
        },
      ];
    }),
  );
  const choice = choices.find((c) => c.id === pick);
  const targets = choice
    ? slotOptions.filter(
        (s) =>
          String(s.offering) === String(choice.offering) &&
          s.type === choice.componentType &&
          String(s.id) !== String(choice.currentSlotId),
      )
    : [];

  function close() {
    setOpen(false);
    setPick("");
    setTarget("");
    setNote("");
    setError("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!token || busy || !choice) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(PATH, {
        token,
        method: "POST",
        body: {
          courseId: choice.courseId,
          componentType: choice.componentType,
          currentSlotId: choice.currentSlotId,
          ...(target ? { requestedSlotId: target } : {}),
          preferenceNote: note,
        },
      });
      toast.success("Slot-change request submitted.");
      close();
      onSubmitted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the request.");
    } finally {
      setBusy(false);
    }
  }

  if (!choices.length)
    return (
      <p className="mb-4 text-sm text-muted-foreground">
        Every assigned slot already has a pending request.
      </p>
    );

  if (!open)
    return (
      <Button className="mb-5 self-start" onClick={() => setOpen(true)}>
        Request slot change
      </Button>
    );

  return (
    <form
      className="mb-5 flex flex-col gap-3 rounded-xl border border-border p-4"
      onSubmit={submit}
    >
      {error && <Alert>{error}</Alert>}
      <fieldset disabled={busy} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            id="change-current-slot"
            label="Assigned course and slot"
            required
            value={pick}
            onChange={(e) => {
              setPick(e.target.value);
              setTarget("");
            }}
          >
            <option value="">Choose an assigned slot</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="change-target-slot"
            label="Change to"
            value={target}
            disabled={!pick || !targets.length}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value="">
              {!pick
                ? "Choose an assigned slot first"
                : targets.length
                  ? "Any other slot (advisor decides)"
                  : "No other slots for this course"}
            </option>
            {targets.map((s) => (
              <option key={String(s.id)} value={String(s.id)}>
                Group {s.groupNumber} · {DAY_LABEL[s.day]}{" "}
                {formatClockRange(s.startTime, s.endTime)} · {s.room}
                {s.remaining <= 0 ? " · Full" : ""}
              </option>
            ))}
          </SelectField>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Note (optional)
          <textarea
            className="rounded-lg border p-2"
            maxLength={2000}
            rows={2}
            placeholder="For example: this clashes with my job on Tuesdays"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={!pick}>
            {busy ? "Submitting…" : "Submit request"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
