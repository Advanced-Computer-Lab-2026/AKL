import { SelectField } from "@/components/SelectField";
import { cn } from "@/lib/utils";

import type { OfferingOption, SlotOption, SlotType } from "../types";
import { DAY_LABEL } from "../utils";

export interface SlotPicks {
  lectureSlot: string;
  tutorialSlot: string;
  labSlot: string;
}

type SlotField = keyof SlotPicks;

/** Stacked on phones, side by side from `sm`; static so Tailwind sees the classes. */
const COLUMNS_CLASS = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
} as const;

const FIELDS: { type: SlotType; field: SlotField; label: string }[] = [
  { type: "LECTURE", field: "lectureSlot", label: "Lecture" },
  { type: "TUTORIAL", field: "tutorialSlot", label: "Tutorial" },
  { type: "LAB", field: "labSlot", label: "Lab" },
];

/** A slot without its group number, for the fixed lecture. */
function slotWhen(slot: SlotOption) {
  return `${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
}

interface OfferingRowProps {
  option: OfferingOption;
  picks: SlotPicks;
  /** Which slot types the coordinator chooses here. */
  fields: SlotField[];
  /** A lecture fixed by the group schedule, shown but not editable. */
  lecture?: SlotOption;
  onPick: (field: SlotField, slotId: string) => void;
}

export function OfferingRow({
  option,
  picks,
  fields,
  lecture,
  onPick,
}: OfferingRowProps) {
  const id = `offering-${option.offering}`;
  const title = `${option.courseCode} · ${option.courseName}`;

  // Only the dropdowns that have slots to offer, sharing the row's full width.
  const shown = FIELDS.filter(
    ({ type, field }) =>
      fields.includes(field) && option.slots.some((s) => s.type === type),
  );

  return (
    <li className="rounded-xl border border-border p-4">
      <p className="font-semibold">{title}</p>

      {lecture && (
        <p className="mt-2 text-sm text-muted-foreground">
          Lecture: {slotWhen(lecture)}
        </p>
      )}

      <div
        className={cn(
          "mt-3 grid grid-cols-1 gap-3",
          COLUMNS_CLASS[shown.length as keyof typeof COLUMNS_CLASS],
        )}
      >
        {shown.map(({ type, field, label }) => {
          const slots = option.slots.filter((slot) => slot.type === type);
          return (
            <SelectField
              key={field}
              id={`${id}-${field}`}
              label={label}
              value={picks[field]}
              onChange={(event) => onPick(field, event.target.value)}
            >
              <option value="">None</option>
              {slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slotWhen(slot)}
                </option>
              ))}
            </SelectField>
          );
        })}
      </div>
    </li>
  );
}
