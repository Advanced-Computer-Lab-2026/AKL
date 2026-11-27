import { Lock } from "lucide-react";

import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

import type { RequestCourse } from "../hooks/useExtraHoursRequest";
import { formatEgp } from "../requestRules";

interface CourseRowProps {
  course: RequestCourse;
  isSelected: boolean;
  isDisabled: boolean;
  /** False for a new course while the draft has a repeated one: it can't be picked. */
  isAllowed: boolean;
  onSelect: () => void;
}

function CourseRow({
  course,
  isSelected,
  isDisabled,
  isAllowed,
  onSelect,
}: CourseRowProps) {
  const { offering, hours, isRepeated, rateCents } = course;
  const id = `extra-${offering._id}`;

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-control border px-3 py-2",
        isSelected ? "border-primary" : "border-border",
        !isAllowed && "opacity-60",
      )}
    >
      {/* Styled like the graduation plan's tick boxes: a dashed box with a lock when it can't be picked. */}
      <span className="relative inline-grid size-5 shrink-0 place-items-center">
        <input
          type="radio"
          id={id}
          name="extra-hours-course"
          checked={isSelected}
          disabled={isDisabled || !isAllowed}
          onChange={onSelect}
          className={cn(
            "size-5 cursor-pointer appearance-none rounded-full border-2 border-border bg-background transition-colors outline-none",
            "checked:border-primary hover:border-primary/70",
            "focus-visible:ring-3 focus-visible:ring-ring/50",
            "disabled:cursor-not-allowed disabled:hover:border-border",
            !isAllowed && "border-dashed bg-muted",
          )}
        />
        {isSelected && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 rounded-full bg-primary"
          />
        )}
        {!isAllowed && (
          <Lock
            aria-hidden="true"
            className="pointer-events-none absolute size-3 text-muted-foreground"
          />
        )}
      </span>
      <label htmlFor={id} className="flex min-w-0 flex-1 flex-col text-sm">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{offering.course.code}</span>
          {isRepeated && <StatusPill tone="muted">Repeated</StatusPill>}
        </span>
        <span className="truncate text-muted-foreground">
          {offering.course.name}
        </span>
      </label>
      <span className="shrink-0 text-end text-sm tabular-nums">
        <span className="block font-semibold">{hours} h</span>
        <span className="block text-xs text-muted-foreground">
          {formatEgp(rateCents)}/h
        </span>
      </span>
    </li>
  );
}

interface ExtraHoursCourseListProps {
  courses: RequestCourse[];
  selectedId: string | null;
  isDisabled: boolean;
  /** How far the draft is over the allowance: the hours being paid for. */
  overAllowance: number;
  onToggle: (offeringId: string, isOn: boolean) => void;
}

const hoursText = (hours: number) =>
  `${hours} ${hours === 1 ? "hour" : "hours"}`;

/**
 * The draft's courses, one to pick: the extra hours (only those over the
 * allowance) are charged at the chosen course's rate, whatever its length.
 */
export function ExtraHoursCourseList({
  courses,
  selectedId,
  isDisabled,
  overAllowance,
  onToggle,
}: ExtraHoursCourseListProps) {
  // A repeated course in the draft must carry the extra hours: the new ones are greyed out.
  const hasRepeated = courses.some((course) => course.isRepeated);

  return (
    <section
      aria-labelledby="extra-group-draft"
      className="flex flex-col gap-2"
    >
      <div>
        <h3 id="extra-group-draft" className="text-sm font-semibold">
          In the draft · {hoursText(overAllowance)} over the allowance
        </h3>
        <p className="text-sm text-muted-foreground">
          Pick the course to charge the {hoursText(overAllowance)} to. Only
          those hours are paid for, at that course&apos;s rate.
          {hasRepeated &&
            " The draft has a repeated course, so pick one of the repeated courses."}
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {courses.map((course) => (
          <CourseRow
            key={course.offering._id}
            course={course}
            isSelected={course.offering._id === selectedId}
            isDisabled={isDisabled}
            isAllowed={!hasRepeated || course.isRepeated}
            onSelect={() => onToggle(course.offering._id, true)}
          />
        ))}
      </ul>
    </section>
  );
}
