import type { OfferingOption, SlotType } from "../types";
import { DAY_LABEL } from "../utils";

const TYPES: { type: SlotType; label: string }[] = [
  { type: "LECTURE", label: "Lectures" },
  { type: "TUTORIAL", label: "Tutorials" },
  { type: "LAB", label: "Labs" },
];

interface SlotCapacityListProps {
  option: OfferingOption;
  /** Slot ids picked for this course in the draft. */
  pickedIds: string[];
}

/** Every lecture, tutorial and lab slot of one course, with its remaining seats. */
export function SlotCapacityList({ option, pickedIds }: SlotCapacityListProps) {
  const groups = TYPES.map(({ type, label }) => ({
    label,
    slots: option.slots.filter((slot) => slot.type === type),
  })).filter((group) => group.slots.length > 0);

  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This course has no slots this term.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md bg-muted/50 p-3">
      {groups.map(({ label, slots }) => (
        <div key={label}>
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </h4>
          <ul className="flex flex-col gap-1">
            {slots.map((slot) => {
              const isFull = slot.remaining === 0;
              const isPicked = pickedIds.includes(slot.id);
              return (
                <li
                  key={slot.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"
                >
                  <span>
                    <span className="font-medium">G{slot.groupNumber}</span>{" "}
                    {DAY_LABEL[slot.day]} {slot.startTime}–{slot.endTime} ·{" "}
                    {slot.room}
                    {isPicked && (
                      <span className="ml-2 text-xs font-semibold text-primary">
                        Picked
                      </span>
                    )}
                  </span>
                  <span
                    className={`tabular-nums ${isFull ? "font-semibold text-destructive" : "text-muted-foreground"}`}
                  >
                    {isFull
                      ? "Full"
                      : `${slot.remaining} / ${slot.maxCapacity} seats left`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
