import { useState } from "react";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import type { OfferingOption, ScheduleView, SlotChangeRequest } from "../types";
import { DAY_LABEL, slotsOverlap } from "../utils";
import { formatClockRange } from "@/lib/dateTime";

interface SlotChangeDecisionFormProps {
  request: SlotChangeRequest;
  options: OfferingOption[];
  schedule?: ScheduleView;
  busy: boolean;
  decide: (body: {
    status: "APPROVED" | "REJECTED";
    response: string;
    replacementSlotId?: string;
  }) => void;
}
const slotFields = [
  "lectureSlot",
  "lectureSlot2",
  "tutorialSlot",
  "tutorialSlot2",
  "labSlot",
  "labSlot2",
] as const;

export function SlotChangeDecisionForm({
  request,
  options,
  schedule,
  busy,
  decide,
}: SlotChangeDecisionFormProps) {
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | null>(
    null,
  );
  // Start from the slot the student asked for, if they named one.
  const [replacement, setReplacement] = useState(
    request.requestedSlot?._id ?? "",
  );
  const [response, setResponse] = useState("");
  const assigned = new Set(
    (schedule?.entries ?? []).flatMap((entry) =>
      slotFields.map((field) => entry[field]).filter(Boolean),
    ),
  );
  const otherSlots = options
    .flatMap((offering) => offering.slots)
    .filter(
      (slot) => assigned.has(slot.id) && slot.id !== request.currentSlot?._id,
    );
  const choices = (
    options.find((offering) => offering.offering === request.offering)?.slots ??
    []
  )
    .filter(
      (slot) =>
        slot.type === request.componentType &&
        slot.id !== request.currentSlot?._id,
    )
    .map((slot) => ({
      ...slot,
      unavailable:
        slot.remaining <= 0
          ? "Full"
          : otherSlots.some((other) => slotsOverlap(slot, other))
            ? "Overlaps the current timetable"
            : "",
    }));
  const proposed = choices.find((slot) => slot.id === replacement);
  const canApprove = !!proposed && !proposed.unavailable;
  return (
    <form
      className="mt-2 flex w-full flex-col gap-4 border-t border-border pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || !decision || (decision === "APPROVED" && !canApprove))
          return;
        decide({
          status: decision,
          response,
          ...(decision === "APPROVED"
            ? { replacementSlotId: replacement }
            : {}),
        });
      }}
    >
      <fieldset disabled={busy}>
        <legend className="mb-3 font-semibold">Your decision</legend>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant={decision === "APPROVED" ? "approve" : "outline"}
            aria-pressed={decision === "APPROVED"}
            onClick={() => setDecision("APPROVED")}
          >
            Approve a different slot
          </Button>
          <Button
            type="button"
            variant={decision === "REJECTED" ? "destructive" : "outline"}
            aria-pressed={decision === "REJECTED"}
            onClick={() => setDecision("REJECTED")}
          >
            Keep the current slot
          </Button>
        </div>
      </fieldset>
      {decision === "APPROVED" && (
        <>
          <SelectField
            id={`replacement-${request._id}`}
            label="Choose the replacement slot"
            value={replacement}
            disabled={busy}
            onChange={(event) => setReplacement(event.target.value)}
          >
            <option value="">Select a replacement</option>
            {choices.map((slot) => (
              <option
                key={slot.id}
                value={slot.id}
                disabled={!!slot.unavailable}
              >
                Group {slot.groupNumber} · {DAY_LABEL[slot.day]}{" "}
                {formatClockRange(slot.startTime, slot.endTime)} · {slot.room} ·{" "}
                {slot.unavailable || `${slot.remaining} seats free`}
              </option>
            ))}
          </SelectField>
          {!choices.some((slot) => !slot.unavailable) && (
            <p className="text-sm text-muted-foreground">
              No available replacement fits this timetable. You can keep the
              current slot or review the course offerings.
            </p>
          )}
          {canApprove && (
            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-semibold">
                New {request.componentType.toLowerCase()}: group{" "}
                {proposed.groupNumber}
              </p>
              <p className="mt-1">
                {DAY_LABEL[proposed.day]}{" "}
                {formatClockRange(proposed.startTime, proposed.endTime)} ·{" "}
                {proposed.room}
              </p>
              <p className="mt-2 text-muted-foreground">
                Only this {request.componentType.toLowerCase()} changes. The
                rest of the student&apos;s timetable stays the same.
              </p>
            </div>
          )}
        </>
      )}
      {decision && (
        <>
          {decision === "REJECTED" && (
            <p className="text-sm text-muted-foreground">
              The request will be rejected. The student keeps their current
              slot.
            </p>
          )}
          <TextAreaField
            id={`response-${request._id}`}
            label="Message to the student (optional)"
            value={response}
            disabled={busy}
            maxLength={2000}
            placeholder="Explain your decision so the student knows what happens next."
            onChange={(event) => setResponse(event.target.value)}
          />
          <Button
            className="self-start"
            variant={decision === "APPROVED" ? "approve" : "destructive"}
            type="submit"
            disabled={busy || (decision === "APPROVED" && !canApprove)}
          >
            {busy
              ? "Saving decision…"
              : decision === "APPROVED"
                ? "Approve slot change"
                : "Reject request"}
          </Button>
        </>
      )}
    </form>
  );
}
