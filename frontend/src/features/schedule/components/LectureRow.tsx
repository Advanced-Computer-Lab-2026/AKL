import * as React from "react";
import { ChevronDown, Lock } from "lucide-react";

import { Highlight } from "@/components/Highlight";
import { SelectField } from "@/components/SelectField";

import type { OfferingOption, SlotOption } from "../types";
import { DAY_LABEL, slotsOverlap } from "../utils";
import { formatClockRange } from "@/lib/dateTime";
import { IneligibleReasonText } from "./IneligibleReasonText";

function lectureLabel(slot: SlotOption, showCapacity = false, isHeld = false) {
  const when = `${DAY_LABEL[slot.day]} ${formatClockRange(slot.startTime, slot.endTime)} · ${slot.room}`;
  if (!showCapacity) return when;
  if (isHeld) return `${when} · seat held for this student`;
  return `${when} · ${slot.remaining === 0 ? "Full" : `${slot.remaining} left`}`;
}

/**
 * A full slot can't be newly picked. The current pick stays selectable, and so
 * does a slot whose seat the saved draft already holds (switching back to it
 * takes no new seat).
 */
function isUnavailable(
  slot: SlotOption,
  picked: string,
  showCapacity: boolean,
  isHeld: boolean,
) {
  return showCapacity && slot.remaining === 0 && slot.id !== picked && !isHeld;
}

/** Tutorial and lab picks shown under the lecture, for schedules that choose all three. */
export interface ExtraSlots {
  tutorialSlot: string;
  labSlot: string;
  onPick: (field: "tutorialSlot" | "labSlot", slotId: string) => void;
}

interface LectureRowProps {
  option: OfferingOption;
  search?: string;
  /** One chosen slot id ("" for none) per lecture dropdown; undefined when the course is not in the group. */
  lectureSlots: string[] | undefined;
  onToggle: (isIncluded: boolean) => void;
  onPick: (index: number, slotId: string) => void;
  extra?: ExtraSlots;
  /** Mandatory course: stays ticked. */
  isLocked?: boolean;
  /** The course set is fixed (e.g. by a graduation plan): only its slots can change. */
  isFixed?: boolean;
  /** Slots already chosen elsewhere, other than this dropdown's own; they are hidden from its choices. */
  takenBy?: (index: number) => SlotOption[];
  /** Shows remaining seats and picks slots with toggle buttons instead of dropdowns. */
  showCapacity?: boolean;
  /** Slots the saved schedule already holds a seat in. */
  isHeld?: (slotId: string) => boolean;
  /**
   * Why the student can't take this course. When set, the row is greyed out
   * and can't be ticked; if it is already ticked, the reasons show as an error
   * so it can be unticked.
   */
  ineligibleReasons?: string[];
}

interface SlotButtonsProps {
  courseCode: string;
  /** "Lecture", "Tutorial" or "Lab". */
  label: string;
  slots: SlotOption[];
  /** The picked slot id, "" for none. */
  picked: string;
  /** Called with the slot id to pick it, or "" to remove the pick. */
  onPick: (slotId: string) => void;
  isHeld: (slotId: string) => boolean;
  /** View only, e.g. for a course the student can't take. */
  isReadOnly?: boolean;
}

/**
 * One class type's slots as toggle buttons: click a slot to pick it, click the
 * picked slot again to remove it. Shows each slot's remaining seats; full slots
 * are disabled unless picked or already held by this schedule.
 */
function SlotButtons({
  courseCode,
  label,
  slots,
  picked,
  onPick,
  isHeld,
  isReadOnly = false,
}: SlotButtonsProps) {
  return (
    <fieldset className="w-full basis-full">
      <legend className="mb-1 text-xs font-semibold text-muted-foreground">
        {label}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {slots.map((slot) => {
          const isPicked = slot.id === picked;
          const held = isHeld(slot.id);
          const isDisabled =
            isReadOnly || isUnavailable(slot, picked, true, held);
          const isFull = slot.remaining === 0;
          // Remaining capacity, e.g. "12 left".
          const seats = held
            ? "seat held"
            : isFull
              ? "Full"
              : `${slot.remaining} left`;
          const seatsSpoken = held
            ? "seat held for this student"
            : isFull
              ? "full"
              : `${slot.remaining} seats left`;
          return (
            <button
              key={slot.id}
              type="button"
              aria-pressed={isPicked}
              aria-label={`${courseCode} ${label.toLowerCase()} group ${slot.groupNumber}: ${DAY_LABEL[slot.day]} ${formatClockRange(slot.startTime, slot.endTime)}, ${slot.room}, ${seatsSpoken}${isPicked ? ". Picked; click again to remove" : ""}`}
              title={isPicked ? "Click again to remove" : undefined}
              disabled={isDisabled}
              onClick={() => onPick(isPicked ? "" : slot.id)}
              className={`flex flex-col items-start rounded-md border px-2 py-1 text-left text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none ${
                isPicked
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              } ${isDisabled ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <span className="font-medium">
                G{slot.groupNumber} · {DAY_LABEL[slot.day]}{" "}
                {formatClockRange(slot.startTime, slot.endTime)}
              </span>
              <span
                className={
                  isPicked
                    ? "opacity-90"
                    : isFull && !held
                      ? "text-destructive"
                      : "text-muted-foreground"
                }
              >
                {slot.room} · <span className="tabular-nums">{seats}</span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** One line: include a course in the group, and choose its lecture. */
export function LectureRow({
  option,
  search = "",
  lectureSlots,
  onToggle,
  onPick,
  extra,
  isLocked,
  isFixed = false,
  takenBy,
  showCapacity = false,
  isHeld = () => false,
  ineligibleReasons,
}: LectureRowProps) {
  const isChosen = lectureSlots !== undefined;
  const id = `offering-${option.offering}`;
  const isIneligible = Boolean(ineligibleReasons?.length);
  // Greyed out until ticked; a ticked ineligible course stays fully visible to fix.
  const isGreyed = isIneligible && !isChosen;
  const lectures = option.slots.filter((slot) => slot.type === "LECTURE");
  const tutorials = option.slots.filter((slot) => slot.type === "TUTORIAL");
  const labs = option.slots.filter((slot) => slot.type === "LAB");
  // Advising drafts: each row's slots can be shown or hidden; a ticked course
  // starts with them shown, and ticking a course opens them.
  const [isSlotsOpen, setIsSlotsOpen] = React.useState(isChosen);
  const slotsId = `${id}-slots`;

  return (
    <li
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2 ${
        isIneligible && isChosen
          ? "border-destructive/50"
          : isGreyed
            ? "border-dashed border-border bg-muted/40"
            : "border-border"
      }`}
    >
      <label
        htmlFor={isGreyed ? undefined : id}
        className={`flex min-w-48 flex-1 items-center gap-3 text-sm ${
          isGreyed ? "cursor-not-allowed text-muted-foreground" : ""
        }`}
      >
        {/* An ineligible course can't be added: a lock instead of a checkbox.
            If it is already ticked, the checkbox stays so it can be removed. */}
        {isGreyed ? (
          <Lock
            id={id}
            role="img"
            aria-label={`${option.courseCode} is locked: not available to this student`}
            aria-describedby={`${id}-ineligible`}
            className="size-4 shrink-0 text-muted-foreground"
          />
        ) : (
          <input
            id={id}
            type="checkbox"
            className="size-4 shrink-0 accent-primary"
            checked={isChosen}
            disabled={isLocked || isFixed}
            aria-describedby={isIneligible ? `${id}-ineligible` : undefined}
            onChange={(event) => {
              onToggle(event.target.checked);
              if (event.target.checked) setIsSlotsOpen(true);
            }}
          />
        )}
        <span className="min-w-0">
          <span className="font-semibold">
            <Highlight text={option.courseCode} search={search} />
          </span>
          {isLocked && (
            <span className="ml-2 inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              Mandatory
            </span>
          )}
          <span className="block truncate text-muted-foreground">
            <Highlight text={option.courseName} search={search} />
          </span>
        </span>
      </label>

      {showCapacity && (
        <button
          type="button"
          aria-expanded={isSlotsOpen}
          aria-controls={isSlotsOpen ? slotsId : undefined}
          aria-label={`${isSlotsOpen ? "Hide" : "Show"} ${option.courseCode} available slots`}
          title={isSlotsOpen ? "Hide slots" : "Show slots"}
          onClick={() => setIsSlotsOpen((open) => !open)}
          className="ml-auto flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
        >
          Slots
          <ChevronDown
            aria-hidden
            className={`size-3.5 transition-transform motion-reduce:transition-none ${
              isSlotsOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {isIneligible && (
        <ul
          id={`${id}-ineligible`}
          aria-label={
            isChosen
              ? `${option.courseCode} can't be in this schedule`
              : `Why ${option.courseCode} isn't available`
          }
          className={`w-full basis-full list-disc pl-11 text-xs ${
            isChosen ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {isChosen && (
            <li className="list-none -ml-4 font-semibold">
              {isLocked
                ? "Mandatory, but the server will reject it until this is resolved:"
                : "Not available to this student; untick it to save:"}
            </li>
          )}
          {ineligibleReasons!.map((reason) => (
            <li key={reason} className="my-0.5">
              <IneligibleReasonText reason={reason} capitalize />
            </li>
          ))}
        </ul>
      )}

      {/* Advising drafts: toggle buttons, so a picked slot is removed by clicking it again.
          Picking a slot of an unticked course adds the course. */}
      {showCapacity && isSlotsOpen && (
        <div id={slotsId} className="flex w-full basis-full flex-col gap-2">
          {option.slots.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No slots for this course.
            </p>
          )}
          {lectures.length > 0 &&
            (lectureSlots ?? [""]).map((lectureSlot, index, all) => (
              <SlotButtons
                key={index}
                courseCode={option.courseCode}
                label={all.length > 1 ? `Lecture ${index + 1}` : "Lecture"}
                slots={lectures}
                picked={lectureSlot}
                onPick={(slotId) => onPick(index, slotId)}
                isHeld={isHeld}
                isReadOnly={isGreyed}
              />
            ))}
          {extra &&
            (
              [
                ["tutorialSlot", "Tutorial", tutorials],
                ["labSlot", "Lab", labs],
              ] as const
            ).map(
              ([field, label, slots]) =>
                slots.length > 0 && (
                  <SlotButtons
                    key={field}
                    courseCode={option.courseCode}
                    label={label}
                    slots={slots}
                    picked={extra[field]}
                    onPick={(slotId) => extra.onPick(field, slotId)}
                    isHeld={isHeld}
                    isReadOnly={isGreyed}
                  />
                ),
            )}
        </div>
      )}

      {!showCapacity &&
        lectureSlots !== undefined &&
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
                    disabled={isUnavailable(
                      slot,
                      lectureSlot,
                      showCapacity,
                      isHeld(slot.id),
                    )}
                  >
                    {lectureLabel(slot, showCapacity, isHeld(slot.id))}
                  </option>
                ))}
            </SelectField>
          </div>
        ))}

      {!showCapacity && lectureSlots !== undefined && extra && (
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
                          isHeld(slot.id),
                        )}
                      >
                        {lectureLabel(slot, showCapacity, isHeld(slot.id))}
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
