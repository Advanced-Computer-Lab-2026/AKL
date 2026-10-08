import { SelectField } from "@/components/SelectField";

import type { OfferingOption, SlotOption } from "../types";
import { DAY_LABEL } from "../utils";

function lectureLabel(slot: SlotOption) {
  return `G${slot.groupNumber} · ${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
}

interface LectureRowProps {
  option: OfferingOption;
  /** The chosen lecture slot id ("" for none); undefined when the course is not in the group. */
  lectureSlot: string | undefined;
  onToggle: (isIncluded: boolean) => void;
  onPick: (slotId: string) => void;
}

/** One line: include a course in the group, and choose its lecture. */
export function LectureRow({
  option,
  lectureSlot,
  onToggle,
  onPick,
}: LectureRowProps) {
  const id = `offering-${option.offering}`;
  const lectures = option.slots.filter((slot) => slot.type === "LECTURE");

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border px-3 py-2">
      <label
        htmlFor={id}
        className="flex min-w-48 flex-1 items-center gap-3 text-sm"
      >
        <input
          id={id}
          type="checkbox"
          className="size-4 shrink-0 accent-primary"
          checked={lectureSlot !== undefined}
          onChange={(event) => onToggle(event.target.checked)}
        />
        <span className="min-w-0">
          <span className="font-semibold">{option.courseCode}</span>
          <span className="block truncate text-muted-foreground">
            {option.courseName}
          </span>
        </span>
      </label>

      {lectureSlot !== undefined && lectures.length > 0 && (
        <div className="w-full basis-full">
          <SelectField
            id={`${id}-lecture`}
            label={`${option.courseCode} lecture`}
            isLabelHidden
            className="h-9 text-sm"
            value={lectureSlot}
            onChange={(event) => onPick(event.target.value)}
          >
            <option value="">No lecture</option>
            {lectures.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {lectureLabel(slot)}
              </option>
            ))}
          </SelectField>
        </div>
      )}
    </li>
  );
}
