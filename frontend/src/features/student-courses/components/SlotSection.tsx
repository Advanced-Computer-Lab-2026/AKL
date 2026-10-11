import { CalendarDays, Clock, MapPin, type LucideIcon } from "lucide-react";
import type * as React from "react";

import type { SlotDetails } from "../api";
import { formatDay, formatTimeRange } from "../labels";

interface SlotSectionProps {
  label: string;
  slots: readonly SlotDetails[];
}

function SlotFact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <dt>
        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/** One assigned slot type (Lecture, Tutorial or Lab) and its group(s). */
export function SlotSection({ label, slots }: SlotSectionProps) {
  return (
    <section className="border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="font-heading text-lg font-semibold">{label}</h3>

      {slots.map((slot) => (
        <div
          key={`${slot.groupNumber}-${slot.day}-${slot.startTime}`}
          className="mt-2.5 flex items-start justify-between gap-4"
        >
          <dl className="flex flex-col gap-1.5 text-base">
            <SlotFact icon={CalendarDays} label="Day">
              {formatDay(slot.day)}
            </SlotFact>
            <SlotFact icon={Clock} label="Time">
              <span className="font-semibold tabular-nums">
                {formatTimeRange(slot.startTime, slot.endTime)}
              </span>
            </SlotFact>
            <SlotFact icon={MapPin} label="Room">
              {slot.room}
            </SlotFact>
          </dl>
          <span className="shrink-0 rounded-full bg-pill px-3 py-1 text-sm font-semibold whitespace-nowrap text-pill-foreground tabular-nums">
            Group {slot.groupNumber}
          </span>
        </div>
      ))}
    </section>
  );
}
