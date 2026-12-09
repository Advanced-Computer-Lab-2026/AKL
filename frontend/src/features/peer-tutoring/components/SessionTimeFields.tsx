import { DateField } from "@/components/DateField";
import { SelectField } from "@/components/SelectField";
import { formatClock } from "@/lib/dateTime";

import { durationLabel } from "../labels";
import { DURATIONS, START_TIMES, type SessionDraft, type SessionDraftErrors } from "../sessionForm";

interface SessionTimeFieldsProps {
  draft: SessionDraft;
  errors: SessionDraftErrors;
  onChange: (changes: Partial<SessionDraft>) => void;
}

/** The day, start time and length of a new session. */
export function SessionTimeFields({ draft, errors, onChange }: SessionTimeFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <DateField
        id="session-date"
        label="Day"
        required
        value={draft.date}
        onChange={(date) => onChange({ date })}
        error={errors.date ?? errors.startsAt}
      />
      <SelectField
        id="session-time"
        label="Starts at"
        required
        value={draft.time}
        onChange={(event) => onChange({ time: event.target.value })}
      >
        {START_TIMES.map((time) => (
          <option key={time} value={time}>
            {formatClock(time)}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="session-duration"
        label="Length"
        required
        value={draft.durationMinutes}
        onChange={(event) => onChange({ durationMinutes: event.target.value })}
      >
        {DURATIONS.map((minutes) => (
          <option key={minutes} value={String(minutes)}>
            {durationLabel(minutes)}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
