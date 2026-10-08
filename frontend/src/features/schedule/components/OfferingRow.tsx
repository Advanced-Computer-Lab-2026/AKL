import { SelectField } from "@/components/SelectField";

import type { OfferingOption, SlotOption, SlotType } from "../types";
import { DAY_LABEL } from "../utils";

export interface SlotPicks {
  lectureSlot: string;
  tutorialSlot: string;
  labSlot: string;
}

type SlotField = keyof SlotPicks;

const FIELDS: { type: SlotType; field: SlotField; label: string }[] = [
  { type: "LECTURE", field: "lectureSlot", label: "Lecture" },
  { type: "TUTORIAL", field: "tutorialSlot", label: "Tutorial" },
  { type: "LAB", field: "labSlot", label: "Lab" },
];

export function slotLabel(slot: SlotOption) {
  return `Group ${slot.groupNumber} · ${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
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

  return (
    <li className="rounded-xl border border-border p-4">
      <p className="font-semibold">{title}</p>

      {lecture && (
        <p className="mt-2 text-sm text-muted-foreground">
          Lecture (from the group schedule): {slotLabel(lecture)}
        </p>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-3">
          {FIELDS.filter(({ field }) => fields.includes(field)).map(
            ({ type, field, label }) => {
              const slots = option.slots.filter((slot) => slot.type === type);
              if (slots.length === 0) return null;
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
                      {slotLabel(slot)}
                    </option>
                  ))}
                </SelectField>
              );
            },
          )}
      </div>
    </li>
  );
}
