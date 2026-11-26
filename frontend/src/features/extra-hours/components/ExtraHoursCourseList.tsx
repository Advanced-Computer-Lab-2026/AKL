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
  /** Left out when the card around it already names the group. */
  title?: string;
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
    <section
      aria-labelledby={title ? headingId : undefined}
      className="flex flex-col gap-2"
    >
      <div>
        {title && (
          <h3 id={headingId} className="text-sm font-semibold">
            {title}
          </h3>
        )}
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
  /** The draft's own courses, or the courses to add (in a card of their own). */
  part: "draft" | "add";
  courses: RequestCourse[];
  selected: ReadonlySet<string>;
  isDisabled: boolean;
  /** How far the draft is over the allowance; 0 hides the draft's courses. */
  overAllowance: number;
  /** Hours of draft courses ticked. */
  draftPicked: number;
  /** Hours of draft courses still to tick to make up the overage. */
  draftLeft: number;
  /** The longest draft course that can still be ticked. */
  draftMax: number;
  /** Hours that can still be added before the limit. */
  room: number;
  fits: (course: RequestCourse) => boolean;
  onToggle: (offeringId: string, isOn: boolean) => void;
}

const hoursText = (hours: number) =>
  `${hours} ${hours === 1 ? "hour" : "hours"}`;

/**
 * The courses to charge as extra hours, one part at a time: the draft's own
 * (only up to the hours it is over the allowance), or courses to add, greyed
 * out when they'd pass the limit.
 */
export function ExtraHoursCourseList({
  part,
  courses,
  selected,
  isDisabled,
  overAllowance,
  draftPicked,
  draftLeft,
  draftMax,
  room,
  fits,
  onToggle,
}: ExtraHoursCourseListProps) {
  const draftDescription =
    draftLeft === 0
      ? draftPicked > overAllowance
        ? `Done: the ticked ${hoursText(draftPicked)} cover the ${hoursText(overAllowance)}.`
        : `Done: the ticked courses make up the ${hoursText(overAllowance)}.`
      : draftMax > draftLeft
        ? `No course is ${hoursText(draftLeft)}, so tick one of ${hoursText(draftMax)} to cover them.`
        : `Tick courses that make up ${draftLeft === overAllowance ? "those" : "the last"} ${hoursText(draftLeft)}.`;
  const shared = { selected, isDisabled, fits, onToggle };
  const toAdd = courses.filter((course) => !course.isInDraft);
  // When none fit, a list of greyed-out courses only adds noise.
  const anyFits = toAdd.some(fits);

  if (part === "draft")
    return (
      <CourseGroup
        id="draft"
        title={`In the draft · ${hoursText(overAllowance)} over the allowance`}
        description={draftDescription}
        courses={courses.filter((course) => course.isInDraft)}
        blockedLabel="More than needed"
        {...shared}
      />
    );

  return (
    <CourseGroup
      id="add"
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
  );
}
