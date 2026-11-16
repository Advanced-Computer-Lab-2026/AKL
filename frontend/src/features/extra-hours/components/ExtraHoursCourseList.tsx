import { StatusPill } from "@/components/StatusPill";

import type { RequestCourse } from "../hooks/useExtraHoursRequest";
import { formatEgp } from "../requestRules";

interface CourseRowProps {
  course: RequestCourse;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: (isOn: boolean) => void;
}

function CourseRow({
  course,
  isSelected,
  isDisabled,
  onToggle,
}: CourseRowProps) {
  const { offering, hours, isRepeated, rateCents } = course;
  const id = `extra-${offering._id}`;

  return (
    <li className="flex items-center gap-3 rounded-control border border-border px-3 py-2">
      <input
        id={id}
        type="checkbox"
        className="size-4 shrink-0 accent-primary"
        checked={isSelected}
        disabled={isDisabled}
        onChange={(event) => onToggle(event.target.checked)}
      />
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

interface CourseGroupProps {
  title: string;
  description: string;
  courses: RequestCourse[];
  selected: ReadonlySet<string>;
  isDisabled: boolean;
  onToggle: (offeringId: string, isOn: boolean) => void;
}

function CourseGroup({
  title,
  description,
  courses,
  selected,
  isDisabled,
  onToggle,
}: CourseGroupProps) {
  const headingId = `extra-group-${title.replace(/\W+/g, "-").toLowerCase()}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div>
        <h3 id={headingId} className="text-sm font-semibold">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {courses.length === 0 ? (
        <p className="text-sm text-muted-foreground">None.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {courses.map((course) => (
            <CourseRow
              key={course.offering._id}
              course={course}
              isSelected={selected.has(course.offering._id)}
              isDisabled={isDisabled}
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
  onToggle: (offeringId: string, isOn: boolean) => void;
}

/** The courses to ask extra hours for: those in the draft, then the others the student may take. */
export function ExtraHoursCourseList({
  courses,
  selected,
  isDisabled,
  onToggle,
}: ExtraHoursCourseListProps) {
  return (
    <div className="flex flex-col gap-6">
      <CourseGroup
        title="In the draft"
        description="Already counted in the draft's hours. Choose the ones that go over the allowance."
        courses={courses.filter((course) => course.isInDraft)}
        selected={selected}
        isDisabled={isDisabled}
        onToggle={onToggle}
      />
      <CourseGroup
        title="Other courses the student can take"
        description="Added to the draft once the request is approved and paid. Assign their slots then."
        courses={courses.filter((course) => !course.isInDraft)}
        selected={selected}
        isDisabled={isDisabled}
        onToggle={onToggle}
      />
    </div>
  );
}
