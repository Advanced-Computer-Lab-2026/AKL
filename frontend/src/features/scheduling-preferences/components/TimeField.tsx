import * as React from "react";

import { SelectField } from "@/components/SelectField";
import { cn } from "@/lib/utils";

type Period = "AM" | "PM";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, "0"),
);
const PERIODS: readonly Period[] = ["AM", "PM"];

interface ParsedTime {
  hour12: number;
  minute: string;
  period: Period;
}

/** "HH:mm" (24-hour; any seconds are ignored) -> hour 1-12, minutes and AM/PM. */
function parseTime(value: string): ParsedTime | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  return {
    hour12: hour % 12 === 0 ? 12 : hour % 12,
    minute: match[2],
    period: hour >= 12 ? "PM" : "AM",
  };
}

/** Hour 1-12, minutes and AM/PM -> "HH:mm" (24-hour), the format the API expects. */
function toTime(hour12: number, minute: string, period: Period) {
  const hour = (hour12 % 12) + (period === "PM" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

interface TimeFieldProps {
  id: string;
  label: string;
  /** "" when not set, otherwise "HH:mm" in 24-hour time. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest and latest allowed times, "HH:mm" in 24-hour time (inclusive). */
  min: string;
  max: string;
}

/**
 * Hours and minutes only (no seconds), with AM/PM as a toggle instead of a
 * typed segment, limited to min..max. The value stays "HH:mm" in 24-hour time.
 */
export function TimeField({
  id,
  label,
  value,
  onChange,
  min,
  max,
}: TimeFieldProps) {
  const parsed = parseTime(value);
  // Remembers the AM/PM choice while no hour is picked (there is no value then).
  const [pendingPeriod, setPendingPeriod] = React.useState<Period>("AM");
  const period = parsed?.period ?? pendingPeriod;

  const isAllowed = (time: string) => time >= min && time <= max;
  const minutesFor = (hour12: number, p: Period) =>
    MINUTES.filter((minute) => isAllowed(toTime(hour12, minute, p)));

  // Only hours that have at least one allowed minute in this AM/PM half.
  const hours = HOURS.filter((hour) => minutesFor(hour, period).length > 0);
  // A stored time outside the range (older data) still shows; the form flags it.
  if (parsed && !hours.includes(parsed.hour12)) hours.push(parsed.hour12);
  // In time-of-day order, so PM lists 12 before 1.
  hours.sort((a, b) =>
    toTime(a, "00", period).localeCompare(toTime(b, "00", period)),
  );

  const minutes = parsed ? minutesFor(parsed.hour12, parsed.period) : [];
  if (parsed && !minutes.includes(parsed.minute)) minutes.push(parsed.minute);
  minutes.sort();

  const chooseHour = (hour12: number) => {
    const allowed = minutesFor(hour12, period);
    const minute =
      parsed && allowed.includes(parsed.minute)
        ? parsed.minute
        : (allowed[0] ?? "00");
    onChange(toTime(hour12, minute, period));
  };

  // Switching AM/PM keeps the time if it's still allowed; otherwise the hour is
  // cleared so one can be picked from the new list.
  const choosePeriod = (next: Period) => {
    setPendingPeriod(next);
    if (!parsed || next === parsed.period) return;
    const switched = toTime(parsed.hour12, parsed.minute, next);
    onChange(isAllowed(switched) ? switched : "");
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="flex items-center gap-1.5">
        <div className="min-w-[4.5rem] flex-1">
          <SelectField
            id={`${id}-hour`}
            label={`${label} hour`}
            isLabelHidden
            value={parsed ? String(parsed.hour12) : ""}
            onChange={(event) =>
              event.target.value
                ? chooseHour(Number(event.target.value))
                : onChange("")
            }
          >
            <option value="">--</option>
            {hours.map((hour) => (
              <option key={hour} value={hour}>
                {hour}
              </option>
            ))}
          </SelectField>
        </div>
        <span aria-hidden="true" className="font-semibold">
          :
        </span>
        <div className="min-w-[4.5rem] flex-1">
          <SelectField
            id={`${id}-minute`}
            label={`${label} minutes`}
            isLabelHidden
            disabled={!parsed}
            value={parsed?.minute ?? ""}
            onChange={(event) =>
              parsed &&
              onChange(toTime(parsed.hour12, event.target.value, parsed.period))
            }
          >
            {!parsed && <option value="">--</option>}
            {minutes.map((minute) => (
              <option key={minute} value={minute}>
                {minute}
              </option>
            ))}
          </SelectField>
        </div>
        <div
          role="group"
          aria-label={`${label}: AM or PM`}
          className="inline-flex h-11 shrink-0 overflow-hidden rounded-lg border border-input bg-card"
        >
          {PERIODS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={period === option}
              onClick={() => choosePeriod(option)}
              className={cn(
                "px-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-inset",
                period === option
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
