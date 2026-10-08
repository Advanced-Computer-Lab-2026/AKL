import { SelectField } from "@/components/SelectField";

import type { OfferingOption, SlotOption, SlotType } from "../types";
import { DAY_LABEL } from "../utils";

export interface SlotPicks {
  lectureSlot: string;
  tutorialSlot: string;
  labSlot: string;
}

const FIELDS: { type: SlotType; field: keyof SlotPicks; label: string }[] = [
  { type: "LECTURE", field: "lectureSlot", label: "Lecture" },
  { type: "TUTORIAL", field: "tutorialSlot", label: "Tutorial" },
  { type: "LAB", field: "labSlot", label: "Lab" },
];

function slotLabel(slot: SlotOption) {
  return `Group ${slot.groupNumber} · ${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
}

interface OfferingRowProps {
  option: OfferingOption;
  /** Undefined when the course is not part of the template. */
  picks: SlotPicks | undefined;
  onToggle: (isIncluded: boolean) => void;
  onPick: (field: keyof SlotPicks, slotId: string) => void;
}

export function OfferingRow({
  option,
  picks,
  onToggle,
  onPick,
}: OfferingRowProps) {
  const id = `offering-${option.offering}`;

  return (
    <li className="rounded-xl border border-border p-4">
      <label htmlFor={id} className="flex items-center gap-3 font-semibold">
        <input
          id={id}
          type="checkbox"
          className="size-4 accent-primary"
          checked={picks !== undefined}
          onChange={(event) => onToggle(event.target.checked)}
        />
        {option.courseCode} · {option.courseName}
      </label>

      {picks && (
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {FIELDS.map(({ type, field, label }) => {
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
          })}
        </div>
      )}
    </li>
  );
}
