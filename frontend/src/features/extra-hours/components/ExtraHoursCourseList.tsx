import { Checkbox } from "@/components/Checkbox";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

import type { RequestCourse } from "../hooks/useExtraHoursRequest";
import { formatEgp } from "../requestRules";

interface CourseRowProps {
  course: RequestCourse;
  isSelected: boolean;
  isDisabled: boolean;
  /** False when it's more than is left to tick. */
  fits: boolean;
  /** Why it can't be ticked, shown as a tag when it doesn't fit. */
  blockedLabel: string;
  onToggle: (isOn: boolean) => void;
}

function CourseRow({
  course,
  isSelected,
  isDisabled,
  fits,
  blockedLabel,
  onToggle,
}: CourseRowProps) {
  const { offering, hours, isRepeated, rateCents } = course;
  const id = `extra-${offering._id}`;

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-control border border-border px-3 py-2",
        !fits && "opacity-60",
      )}
    >
      <Checkbox
        id={id}
        checked={isSelected}
        disabled={isDisabled || !fits}
        onChange={(event) => onToggle(event.target.checked)}
      />
      <label htmlFor={id} className="flex min-w-0 flex-1 flex-col text-sm">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{offering.course.code}</span>
          {isRepeated && <StatusPill tone="muted">Repeated</StatusPill>}
          {!fits && <StatusPill tone="muted">{blockedLabel}</StatusPill>}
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

interface CourseGroupProps {
  id: string;
  title: string;
  description: string;
  courses: RequestCourse[];
  selected: ReadonlySet<string>;
  isDisabled: boolean;
  fits: (course: RequestCourse) => boolean;
  blockedLabel: string;
  onToggle: (offeringId: string, isOn: boolean) => void;
}

function CourseGroup({
  id,
  title,
  description,
  courses,
  selected,
  isDisabled,
  fits,
  blockedLabel,
  onToggle,
}: CourseGroupProps) {
  const headingId = `extra-group-${id}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div>
        <h3 id={headingId} className="text-sm font-semibold">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {/* With no courses, the description already says why. */}
      {courses.length > 0 && (
        <ul className="flex flex-col gap-2">
          {courses.map((course) => (
            <CourseRow
              key={course.offering._id}
              course={course}
              isSelected={selected.has(course.offering._id)}
              isDisabled={isDisabled}
              fits={fits(course)}
              blockedLabel={blockedLabel}
              onToggle={(isOn) => onToggle(course.offering._id, isOn)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface ExtraHoursCourseListProps {
  courses: RequestCourse[];
  selected: ReadonlySet<string>;
  isDisabled: boolean;
  /** How far the draft is over the allowance; 0 hides the draft's courses. */
  overAllowance: number;
  /** Hours of draft courses still to tick to make up the overage. */
  draftLeft: number;
  /** Hours that can still be added before the limit. */
  room: number;
  fits: (course: RequestCourse) => boolean;
  onToggle: (offeringId: string, isOn: boolean) => void;
}

const hoursText = (hours: number) =>
  `${hours} ${hours === 1 ? "hour" : "hours"}`;

/**
 * The courses to charge as extra hours: the draft's own, only when the draft
 * is over the allowance and only up to that many hours, and courses to add,
 * greyed out when they'd pass the limit.
 */
export function ExtraHoursCourseList({
  courses,
  selected,
  isDisabled,
  overAllowance,
  draftLeft,
  room,
  fits,
  onToggle,
}: ExtraHoursCourseListProps) {
  const shared = { selected, isDisabled, fits, onToggle };
  const toAdd = courses.filter((course) => !course.isInDraft);
  // When none fit, a list of greyed-out courses only adds noise.
  const anyFits = toAdd.some(fits);

  return (
    <div className="flex flex-col gap-6">
      {overAllowance > 0 && (
        <CourseGroup
          id="draft"
          title={`In the draft · ${hoursText(overAllowance)} over the allowance`}
          description={
            draftLeft > 0
              ? `Tick courses that make up ${draftLeft === overAllowance ? "those" : "the last"} ${hoursText(draftLeft)}.`
              : `Done: the ticked courses make up the ${hoursText(overAllowance)}.`
          }
          courses={courses.filter((course) => course.isInDraft)}
          blockedLabel="More than needed"
          {...shared}
        />
      )}
      <CourseGroup
        id="add"
        title="Add a course"
        description={
          anyFits
            ? `Adds its hours to the schedule. Up to ${hoursText(room)} more fit under the limit.`
            : room > 0
              ? `Only ${hoursText(room)} more fit under the limit, and every course is longer, so none can be added.`
              : "The schedule is at its limit, so no course can be added."
        }
        courses={anyFits ? toAdd : []}
        blockedLabel="Over the limit"
        {...shared}
      />
    </div>
  );
}
