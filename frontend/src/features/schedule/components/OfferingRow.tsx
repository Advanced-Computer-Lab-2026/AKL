import { SelectField } from "@/components/SelectField";
import { cn } from "@/lib/utils";

import type { OfferingOption, SlotOption, SlotType } from "../types";
import { DAY_LABEL, slotCount, slotsOverlap } from "../utils";
import { formatClockRange } from "@/lib/dateTime";

export interface SlotPicks {
  lectureSlot: string;
  tutorialSlot: string;
  labSlot: string;
  lectureSlot2?: string;
  tutorialSlot2?: string;
  labSlot2?: string;
}

type SlotField = keyof SlotPicks;

/** Stacked on phones, side by side from `sm`; static so Tailwind sees the classes. */
const COLUMNS_CLASS = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
} as const;

/** The second dropdown of a type only appears for courses that need two slots. */
const FIELDS: {
  type: SlotType;
  field: SlotField;
  label: string;
  index: number;
}[] = [
  { type: "LECTURE", field: "lectureSlot", label: "Lecture", index: 0 },
  { type: "LECTURE", field: "lectureSlot2", label: "Lecture 2", index: 1 },
  { type: "TUTORIAL", field: "tutorialSlot", label: "Tutorial", index: 0 },
  { type: "TUTORIAL", field: "tutorialSlot2", label: "Tutorial 2", index: 1 },
  { type: "LAB", field: "labSlot", label: "Lab", index: 0 },
  { type: "LAB", field: "labSlot2", label: "Lab 2", index: 1 },
];

/** A slot without its group number, for the fixed lecture. */
function slotWhen(slot: SlotOption) {
  return `${DAY_LABEL[slot.day]} ${formatClockRange(slot.startTime, slot.endTime)} · ${slot.room}`;
}

interface OfferingRowProps {
  option: OfferingOption;
  picks: SlotPicks;
  /** Which slot types the coordinator chooses here. */
  fields: SlotField[];
  /** The lectures fixed by the group schedule, shown but not editable. */
  lectures?: SlotOption[];
  /** The slots already chosen elsewhere in the schedule, other than this dropdown's own. */
  takenBy?: (field: SlotField) => SlotOption[];
  onPick: (field: SlotField, slotId: string) => void;
}

export function OfferingRow({
  option,
  picks,
  fields,
  lectures = [],
  takenBy,
  onPick,
}: OfferingRowProps) {
  const id = `offering-${option.offering}`;
  const title = `${option.courseCode} · ${option.courseName}`;

  // Only the dropdowns the course's hours call for, sharing the row's full width.
  const shown = FIELDS.filter(
    ({ type, field, index }) =>
      fields.includes(field) && index < slotCount(option, type),
  );

  return (
    <li className="rounded-xl border border-border p-4">
      <p className="font-semibold">{title}</p>

      {lectures.map((lecture) => (
        <p key={lecture.id} className="mt-2 text-sm text-muted-foreground">
          Lecture: {slotWhen(lecture)}
        </p>
      ))}

      {shown.length === 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          No tutorials or labs to choose for this course.
        </p>
      )}

      <div
        className={cn(
          "mt-3 grid grid-cols-1 gap-3 empty:hidden",
          COLUMNS_CLASS[
            Math.min(shown.length, 3) as keyof typeof COLUMNS_CLASS
          ],
        )}
      >
        {shown.map(({ type, field, label }) => {
          // A slot taken (or overlapped) by another choice is hidden; this dropdown's own pick stays.
          const taken = takenBy?.(field) ?? [];
          const slots = option.slots.filter(
            (slot) =>
              slot.type === type &&
              (slot.id === picks[field] ||
                !taken.some((other) => slotsOverlap(slot, other))),
          );
          return (
            <SelectField
              key={field}
              id={`${id}-${field}`}
              label={label}
              value={picks[field] ?? ""}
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
