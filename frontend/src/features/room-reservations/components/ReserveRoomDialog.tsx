import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import {
  createRoomRequest,
  type Availability,
  type RoomDay,
  type RoomRequestReason,
} from "../api";
import {
  AFTER_HOURS_PERIOD,
  DAY_LABEL,
  periodName,
  REASON_LABEL,
  ROOM_TYPE_LABEL,
  timeRange,
} from "../labels";
import type { Pick } from "./AvailabilityGrid";

interface ReserveRoomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availability: Availability;
  initial: Pick;
  onSent: () => void;
}

const REASONS = Object.keys(REASON_LABEL) as RoomRequestReason[];

/** The popup that sends a request: reason, why, and the day and period (which can still change). */
export function ReserveRoomDialog({
  open,
  onOpenChange,
  availability,
  initial,
  onSent,
}: ReserveRoomDialogProps) {
  const { token } = useAuth();
  const [day, setDay] = React.useState<RoomDay>(initial.day);
  const [period, setPeriod] = React.useState(initial.period);
  const [reason, setReason] = React.useState<RoomRequestReason | "">("");
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const { isSaving, error, submit } = useFormSubmit();

  const freeDays = availability.days.filter(({ periods }) =>
    periods.some((p) => p.state === "AVAILABLE"),
  );
  const freePeriods =
    availability.days
      .find((entry) => entry.day === day)
      ?.periods.filter((p) => p.state === "AVAILABLE") ?? [];
  const left = availability.quota.limit - availability.quota.used;
  const isOther = reason === "OTHER";

  const changeDay = (next: RoomDay) => {
    setDay(next);
    const firstFree = availability.days
      .find((entry) => entry.day === next)
      ?.periods.find((p) => p.state === "AVAILABLE");
    if (firstFree) setPeriod(firstFree.period);
  };

  const send = () => {
    if (!token || !reason) return;
    if (isOther && !note.trim()) {
      setNoteError("You must add a note explaining what you need the room for.");
      return;
    }
    void submit(async () => {
      await createRoomRequest(token, {
        roomType: availability.roomType,
        day,
        period,
        reason,
        note: note.trim(),
      });
      toast.success(
        "Request sent. You'll be notified when the coordinator decides.",
      );
      onSent();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onOpenChange(false);
      }}
      title="Reserve a room"
      subtitle={ROOM_TYPE_LABEL[availability.roomType]}
      compact
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <p className="rounded-control bg-pill px-3 py-2 text-sm font-semibold text-pill-foreground">
          {left} of {availability.quota.limit} requests left this week
          {left === 1 && ". This is your last one"}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="reserve-day"
            label="Day"
            value={day}
            onChange={(event) => changeDay(event.target.value as RoomDay)}
          >
            {freeDays.map(({ day: value }) => (
              <option key={value} value={value}>
                {DAY_LABEL[value]}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="reserve-period"
            label="Period"
            value={period}
            onChange={(event) => setPeriod(Number(event.target.value))}
          >
            {freePeriods.map((p) => (
              <option key={p.period} value={p.period}>
                {p.period === AFTER_HOURS_PERIOD ? periodName(p.period) : p.period} · {timeRange(p.start, p.end)}
              </option>
            ))}
          </SelectField>
        </div>
        <SelectField
          id="reserve-reason"
          label="Reason"
          required
          value={reason}
          onChange={(event) => {
            setReason(event.target.value as RoomRequestReason);
            setNoteError(undefined);
          }}
        >
          <option value="" disabled>
            Choose a reason
          </option>
          {REASONS.map((value) => (
            <option key={value} value={value}>
              {REASON_LABEL[value]}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          id="reserve-note"
          label={isOther ? "Why do you need it?" : "Note for the coordinator"}
          isRequired={isOther}
          value={note}
          maxLength={500}
          rows={3}
          error={noteError}
          placeholder={
            isOther ? "What do you need the room for?" : "Optional: anything the coordinator should know"
          }
          onChange={(event) => {
            setNote(event.target.value);
            if (noteError) setNoteError(undefined);
          }}
        />
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving || !reason}>
            {isSaving ? "Sending…" : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
