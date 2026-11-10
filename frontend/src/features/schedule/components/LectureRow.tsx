import * as React from "react";

import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/ui/button";

import type { OfferingOption, SlotOption } from "../types";
import { DAY_LABEL, slotsOverlap } from "../utils";
import { SlotCapacityList } from "./SlotCapacityList";

function lectureLabel(slot: SlotOption, showCapacity = false) {
  const when = `${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime} · ${slot.room}`;
  if (!showCapacity) return when;
  return `${when} · ${slot.remaining === 0 ? "Full" : `${slot.remaining} left`}`;
}

/** A full slot can't be newly picked, but the current pick stays selectable. */
function isUnavailable(slot: SlotOption, picked: string, showCapacity: boolean) {
  return showCapacity && slot.remaining === 0 && slot.id !== picked;
}

/** Tutorial and lab picks shown under the lecture, for schedules that choose all three. */
export interface ExtraSlots {
  tutorialSlot: string;
  labSlot: string;
  onPick: (field: "tutorialSlot" | "labSlot", slotId: string) => void;
}

interface LectureRowProps {
  option: OfferingOption;
  /** One chosen slot id ("" for none) per lecture dropdown; undefined when the course is not in the group. */
  lectureSlots: string[] | undefined;
  onToggle: (isIncluded: boolean) => void;
  onPick: (index: number, slotId: string) => void;
  extra?: ExtraSlots;
  /** Mandatory course: stays ticked. */
  isLocked?: boolean;
  /** Slots already chosen elsewhere, other than this dropdown's own; they are hidden from its choices. */
  takenBy?: (index: number) => SlotOption[];
  /** Shows remaining seats, disables full slots and offers a "View slots" panel. */
  showCapacity?: boolean;
}

/** One line: include a course in the group, and choose its lecture. */
export function LectureRow({
  option,
  lectureSlots,
  onToggle,
  onPick,
  extra,
  isLocked,
  takenBy,
  showCapacity = false,
}: LectureRowProps) {
  const [isViewingSlots, setIsViewingSlots] = React.useState(false);
  const isChosen = lectureSlots !== undefined;
  const id = `offering-${option.offering}`;
  const pickedIds = [
    ...(lectureSlots ?? []),
    extra?.tutorialSlot ?? "",
    extra?.labSlot ?? "",
  ].filter(Boolean);
  const lectures = option.slots.filter((slot) => slot.type === "LECTURE");
  const tutorials = option.slots.filter((slot) => slot.type === "TUTORIAL");
  const labs = option.slots.filter((slot) => slot.type === "LAB");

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
          checked={lectureSlots !== undefined}
          disabled={isLocked}
          onChange={(event) => onToggle(event.target.checked)}
        />
        <span className="min-w-0">
          <span className="font-semibold">{option.courseCode}</span>
          {isLocked && (
            <span className="ml-2 text-xs text-muted-foreground">
              Mandatory
            </span>
          )}
          <span className="block truncate text-muted-foreground">
            {option.courseName}
          </span>
        </span>
      </label>

      {showCapacity && isChosen && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={isViewingSlots}
          aria-controls={`${id}-slots`}
          onClick={() => setIsViewingSlots((open) => !open)}
        >
          {isViewingSlots ? "Hide slots" : "View slots"}
        </Button>
      )}

      {showCapacity && isChosen && isViewingSlots && (
        <div id={`${id}-slots`} className="w-full basis-full">
          <SlotCapacityList option={option} pickedIds={pickedIds} />
        </div>
      )}

      {lectureSlots !== undefined &&
        lectures.length > 0 &&
        lectureSlots.map((lectureSlot, index) => (
          <div key={index} className="w-full basis-full">
            <SelectField
              id={`${id}-lecture-${index}`}
              label={`${option.courseCode} lecture ${index + 1}`}
              isLabelHidden
              className="h-9 text-sm"
              value={lectureSlot}
              onChange={(event) => onPick(index, event.target.value)}
            >
              <option value="">
                {lectureSlots.length > 1
                  ? `Lecture ${index + 1}`
                  : "No lecture"}
              </option>
              {lectures
                .filter(
                  (slot) =>
                    slot.id === lectureSlot ||
                    !takenBy?.(index).some((other) =>
                      slotsOverlap(slot, other),
                    ),
                )
                .map((slot) => (
                  <option
                    key={slot.id}
                    value={slot.id}
                    disabled={isUnavailable(slot, lectureSlot, showCapacity)}
                  >
                    {lectureLabel(slot, showCapacity)}
                  </option>
                ))}
            </SelectField>
          </div>
        ))}

      {lectureSlots !== undefined && extra && (
        <>
          {(
            [
              ["tutorialSlot", "tutorial", tutorials],
              ["labSlot", "lab", labs],
            ] as const
          ).map(
            ([field, name, slots]) =>
              slots.length > 0 && (
                <div key={field} className="w-full basis-full">
                  <SelectField
                    id={`${id}-${field}`}
                    label={`${option.courseCode} ${name}`}
                    isLabelHidden
                    className="h-9 text-sm"
                    value={extra[field]}
                    onChange={(event) =>
                      extra.onPick(field, event.target.value)
                    }
                  >
                    <option value="">No {name}</option>
                    {slots.map((slot) => (
                      <option
                        key={slot.id}
                        value={slot.id}
                        disabled={isUnavailable(
                          slot,
                          extra[field],
                          showCapacity,
                        )}
                      >
                        {lectureLabel(slot, showCapacity)}
                      </option>
                    ))}
                  </SelectField>
                </div>
              ),
          )}
        </>
      )}
    </li>
  );
}
